// Routine quotidienne : met le site à jour, fabrique la vidéo du jour, la publie, puis envoie un rapport.
// Un journal de chaque exécution est gardé dans logs/, et un résumé dans logs/runs.json.
//
//   node daily.js               -> routine complète
//   node daily.js --simulation  -> tout sauf l'envoi sur YouTube / Facebook
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { sendReport } = require("./report/report");

const root = __dirname;
const logDir = path.join(root, "logs");
fs.mkdirSync(logDir, { recursive: true });
const day = new Date().toISOString().slice(0, 10);
const logFile = path.join(logDir, `${day}.log`);
const simulation = process.argv.includes("--simulation");
const log = (msg) => {
  const line = `[${new Date().toLocaleTimeString("fr-FR")}] ${msg}`;
  console.log(line);
  fs.appendFileSync(logFile, line + "\n");
};
const readJson = (f, fallback) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : fallback);

const errors = [];
function step(name, file, args = []) {
  log(`▶ ${name}`);
  try {
    const out = execFileSync(process.execPath, [path.join(root, file), ...args], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    out.trim().split("\n").filter(Boolean).forEach((l) => log("  " + l));
    return out;
  } catch (e) {
    const msg = (e.stderr || e.stdout || e.message).trim();
    log(`  ❌ ${name} a échoué : ${msg}`);
    errors.push(`${name} : ${msg.split("\n").slice(-3).join(" ").slice(0, 300)}`);
    return null;
  }
}

(async () => {
  const startedAt = new Date();
  log(`===== Routine du jour${simulation ? " (simulation)" : ""} =====`);
  const publishedFile = path.join(root, "publish", "published.json");
  const before = readJson(publishedFile, {});

  step("Photos et prix Amazon", "amazon/update-products.js");
  step("Catalogues des marques partenaires (Awin)", "partenaires/awin.js");
  const siteOut = step("Mise à jour du site", "build.js");
  const videoOut = step("Fabrication de la vidéo du jour", "video/make-video.js");
  let pubOut = null;
  if (videoOut) pubOut = step("Publication", "publish/publish.js", simulation ? ["--simulation"] : []);

  // Ce qui a été publié pendant cette exécution
  const after = readJson(publishedFile, {});
  const published = [];
  for (const [id, platforms] of Object.entries(after)) {
    for (const [platform, r] of Object.entries(platforms)) {
      if (!before[id] || !before[id][platform] || before[id][platform].at !== r.at) published.push({ id, platform, url: r.url, privacy: r.privacy });
    }
  }
  // Les erreurs de publication sont signalées dans la sortie sans faire échouer l'étape
  (pubOut || "").split("\n").filter((l) => l.includes("❌") || l.includes("⚠️")).forEach((l) => errors.push(l.trim()));

  const videoMatch = videoOut && videoOut.match(/🎬 Vidéo : (\S+)/);
  const run = {
    date: startedAt.toISOString(),
    durationSec: Math.round((Date.now() - startedAt) / 1000),
    simulation,
    site: !!siteOut,
    video: videoMatch ? videoMatch[1] : null,
    published,
    errors,
    ok: errors.length === 0,
  };
  const runsFile = path.join(logDir, "runs.json");
  const runs = readJson(runsFile, []);
  runs.push(run);
  fs.writeFileSync(runsFile, JSON.stringify(runs.slice(-100), null, 2));

  log(run.ok ? "===== Terminé sans erreur =====" : "===== Terminé avec des erreurs =====");
  try {
    const where = await sendReport(run, runs);
    log(`📨 Rapport : ${where}`);
  } catch (e) {
    log(`⚠️ Rapport non envoyé : ${e.message}`);
  }
  process.exit(run.ok ? 0 : 1);
})();
