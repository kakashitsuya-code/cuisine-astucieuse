// Usine à vidéos : produit une vidéo verticale (Shorts / Reels) + le texte de publication.
//
//   node video/make-video.js                    -> vidéo suivante dans la rotation (usage quotidien)
//   node video/make-video.js --product <id>     -> vidéo d'un produit précis
//   node video/make-video.js --guide <id>       -> vidéo « Top 5 » d'un guide
//
// Résultat dans video/out/ : <id>.mp4 + <id>.json (titre, description avec liens affiliés, hashtags).
// Musique facultative : déposez des fichiers .mp3 libres de droits dans video/music/.
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const ffmpeg = require("ffmpeg-static");
const { productScript, guideScript } = require("./script");
const { synthesize, joinVoices } = require("./tts");
const { captionChunks, renderFrames } = require("./slides");

const root = path.join(__dirname, "..");
const read = (f) => JSON.parse(fs.readFileSync(path.join(root, f), "utf8"));
const config = read("config.json");
const products = read("data/products.json");
const guides = read("data/guides.json");
const byId = Object.fromEntries(products.map((p) => [p.id, p]));
const outDir = path.join(__dirname, "out");
const statePath = path.join(__dirname, "state.json");

function affiliateLink(p) {
  const tag = encodeURIComponent(config.affiliateTag);
  if (p.asin) return `https://${config.amazonDomain}/dp/${p.asin}?tag=${tag}`;
  return `https://${config.amazonDomain}/s?k=${encodeURIComponent(p.search)}&tag=${tag}`;
}

// Rotation quotidienne : 1 guide tous les 4 jours, sinon un produit pas encore utilisé.
function nextScript() {
  const state = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, "utf8")) : { done: [], count: 0 };
  const candidates =
    state.count % 4 === 3
      ? guides.map((g) => guideScript(g, byId, config))
      : [...products].sort((a, b) => b.score - a.score).map((p) => productScript(p, config));
  let script = candidates.find((s) => !state.done.includes(s.id));
  if (!script) {
    // Tout a été fait une fois : on recommence le cycle pour ce type de vidéo.
    state.done = state.done.filter((id) => !candidates.some((s) => s.id === id));
    script = candidates[0];
  }
  state.done.push(script.id);
  state.count++;
  return { script, save: () => fs.writeFileSync(statePath, JSON.stringify(state, null, 2)) };
}

function chooseScript() {
  const args = process.argv.slice(2);
  const val = (flag) => args[args.indexOf(flag) + 1];
  if (args.includes("--product")) {
    const p = byId[val("--product")];
    if (!p) throw new Error(`Produit inconnu : ${val("--product")}`);
    return { script: productScript(p, config), save: () => {} };
  }
  if (args.includes("--guide")) {
    const g = guides.find((x) => x.id === val("--guide"));
    if (!g) throw new Error(`Guide inconnu : ${val("--guide")}`);
    return { script: guideScript(g, byId, config), save: () => {} };
  }
  return nextScript();
}

function postText(post) {
  const body = post.body
    .replace(/\{\{AFFILIATE:([^}]+)\}\}/g, (_, id) => affiliateLink(byId[id]))
    .replace(/\{\{SITE\}\}/g, config.siteUrl);
  const disclosure = "Lien affilié : nous touchons une petite commission si vous achetez, sans surcoût pour vous.";
  return {
    title: post.title.slice(0, 100),
    description: `${body}\n\n${disclosure}\n\n${post.hashtags.map((h) => "#" + h).join(" ")}`,
    hashtags: post.hashtags,
  };
}

async function main() {
  const { script, save } = chooseScript();
  console.log(`🎬 Vidéo : ${script.id} (${script.scenes.length} scènes)`);
  const work = path.join(outDir, "tmp-" + script.id);
  fs.rmSync(work, { recursive: true, force: true });
  fs.mkdirSync(work, { recursive: true });

  // 1. Voix off
  console.log("🎙️  Voix off…");
  const voiceFiles = synthesize(script.scenes.map((s) => s.voice), work);
  const voiceTrack = path.join(work, "voice.wav");
  const durations = joinVoices(voiceFiles, voiceTrack);
  const total = durations.reduce((a, b) => a + b, 0);

  // 2. Découpage en sous-titres, chaque morceau dure en proportion de sa longueur
  const timeline = [];
  let t = 0;
  script.scenes.forEach((scene, i) => {
    const chunks = captionChunks(scene.voice);
    const letters = chunks.reduce((a, c) => a + c.length, 0);
    chunks.forEach((caption) => {
      const d = (durations[i] * caption.length) / letters;
      timeline.push({ scene, caption, start: t, duration: d });
      t += d;
    });
  });

  // 3. Images
  console.log(`🖼️  ${timeline.length} images…`);
  const frames = await renderFrames(timeline, total, work, config.siteName);

  // 4. Montage
  console.log("🎞️  Montage…");
  const list = timeline.map((x, i) => `file '${frames[i].replace(/\\/g, "/")}'\nduration ${x.duration.toFixed(3)}`);
  list.push(`file '${frames[frames.length - 1].replace(/\\/g, "/")}'`);
  const listFile = path.join(work, "frames.txt");
  fs.writeFileSync(listFile, list.join("\n"));

  const musicDir = path.join(__dirname, "music");
  const tracks = fs.existsSync(musicDir) ? fs.readdirSync(musicDir).filter((f) => /\.(mp3|m4a|wav)$/i.test(f)) : [];
  const outFile = path.join(outDir, `${script.id}.mp4`);
  const args = ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", listFile, "-i", voiceTrack];
  let audioMap = ["-map", "1:a"];
  if (tracks.length) {
    const music = path.join(musicDir, tracks[Math.floor(Math.random() * tracks.length)]);
    args.push("-stream_loop", "-1", "-i", music);
    args.push("-filter_complex", "[2:a]volume=0.12[m];[1:a][m]amix=inputs=2:duration=first:normalize=0[a]");
    audioMap = ["-map", "[a]"];
  }
  args.push(
    "-map", "0:v", ...audioMap,
    "-vf", "fps=30,format=yuv420p",
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "22",
    "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart",
    outFile
  );
  execFileSync(ffmpeg, args, { stdio: "inherit" });

  // 5. Texte de publication pour YouTube / Facebook
  const meta = { id: script.id, video: path.basename(outFile), duration: Math.round(total), createdAt: new Date().toISOString(), ...postText(script.post) };
  fs.writeFileSync(path.join(outDir, `${script.id}.json`), JSON.stringify(meta, null, 2));
  fs.rmSync(work, { recursive: true, force: true });
  save();
  console.log(`✅ ${outFile} (${Math.round(total)} s)`);
}

main().catch((e) => {
  console.error("❌", e.message);
  process.exit(1);
});
