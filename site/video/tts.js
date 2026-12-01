// Voix off : génère un WAV par scène, puis les assemble en une seule piste.
// - En ligne (serveurs GitHub) : Piper, voix française neuronale gratuite.
//   Activée quand les variables PIPER_BIN (programme) et PIPER_MODEL (voix .onnx) sont définies.
// - Sur un PC Windows sans Piper : la voix française de Windows.
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

function synthesize(texts, dir) {
  if (process.env.PIPER_CMD && process.env.PIPER_MODEL) return synthesizePiper(texts, dir);
  if (process.platform === "win32") return synthesizeWindows(texts, dir);
  throw new Error("Aucune voix disponible : définissez PIPER_CMD et PIPER_MODEL.");
}

// Piper récent (paquet Python « piper-tts »), par ex. PIPER_CMD="python3 -m piper".
function synthesizePiper(texts, dir) {
  const [cmd, ...pre] = process.env.PIPER_CMD.split(" ");
  const speed = process.env.PIPER_SPEED || "0.92";
  return texts.map((raw, i) => {
    const file = path.join(dir, `voice-${i}.wav`);
    const text = raw.replace(/\s+/g, " ").trim();
    const base = [...pre, "-m", process.env.PIPER_MODEL, "-f", file];
    try {
      execFileSync(cmd, [...base, "--length-scale", speed, "--", text], { stdio: ["ignore", "ignore", "pipe"] });
    } catch (e) {
      // Si l'option de vitesse n'est pas reconnue, on réessaie à la vitesse normale.
      execFileSync(cmd, [...base, "--", text], { stdio: ["ignore", "ignore", "pipe"] });
    }
    return file;
  });
}

function synthesizeWindows(texts, dir) {
  const jobs = texts.map((text, i) => ({ text, file: path.join(dir, `voice-${i}.wav`) }));
  const jobFile = path.join(dir, "tts-jobs.json");
  fs.writeFileSync(jobFile, JSON.stringify(jobs), "utf8");
  execFileSync("powershell.exe", [
    "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass",
    "-File", path.join(__dirname, "tts.ps1"), "-JobFile", jobFile,
  ], { stdio: "inherit" });
  return jobs.map((j) => j.file);
}

// Lecture minimale d'un WAV PCM : renvoie le format et les données audio.
function readWav(file) {
  const buf = fs.readFileSync(file);
  let pos = 12, fmt = null, data = null;
  while (pos < buf.length) {
    const id = buf.toString("ascii", pos, pos + 4);
    const size = buf.readUInt32LE(pos + 4);
    if (id === "fmt ") fmt = { channels: buf.readUInt16LE(pos + 10), rate: buf.readUInt32LE(pos + 12), bits: buf.readUInt16LE(pos + 22) };
    if (id === "data") data = buf.subarray(pos + 8, pos + 8 + size);
    pos += 8 + size + (size % 2);
  }
  return { ...fmt, data };
}

function writeWav(file, { channels, rate, bits }, data) {
  const h = Buffer.alloc(44);
  const byteRate = (rate * channels * bits) / 8;
  h.write("RIFF", 0); h.writeUInt32LE(36 + data.length, 4); h.write("WAVE", 8);
  h.write("fmt ", 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20);
  h.writeUInt16LE(channels, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(byteRate, 28);
  h.writeUInt16LE((channels * bits) / 8, 32); h.writeUInt16LE(bits, 34);
  h.write("data", 36); h.writeUInt32LE(data.length, 40);
  fs.writeFileSync(file, Buffer.concat([h, data]));
}

// Assemble les voix avec un court silence entre chaque scène.
// Renvoie la durée (en secondes) de chaque scène, silence compris.
function joinVoices(files, outFile, gap = 0.35) {
  const parts = files.map(readWav);
  const fmt = parts[0];
  const bytesPerSec = (fmt.rate * fmt.channels * fmt.bits) / 8;
  const align = (fmt.channels * fmt.bits) / 8;
  const silenceLen = Math.round((gap * bytesPerSec) / align) * align;
  const silence = Buffer.alloc(silenceLen);
  const chunks = [];
  const durations = [];
  for (const p of parts) {
    chunks.push(p.data, silence);
    durations.push((p.data.length + silenceLen) / bytesPerSec);
  }
  writeWav(outFile, fmt, Buffer.concat(chunks));
  return durations;
}

module.exports = { synthesize, joinVoices };
