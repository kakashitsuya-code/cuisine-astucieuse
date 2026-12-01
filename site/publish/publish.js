// Publie les vidéos de video/out/ qui ne l'ont pas encore été, sur les plateformes activées.
//
//   node publish/publish.js              -> publie (selon config.json > publish)
//   node publish/publish.js --simulation -> montre ce qui serait publié, sans rien envoyer
const fs = require("fs");
const path = require("path");
const youtube = require("./youtube");
const facebook = require("./facebook");

const root = path.join(__dirname, "..");
const config = JSON.parse(fs.readFileSync(path.join(root, "config.json"), "utf8"));
const opts = config.publish || {};
const outDir = path.join(root, "video", "out");
const historyFile = path.join(__dirname, "published.json");
const simulation = process.argv.includes("--simulation");

const PLATFORMS = {
  youtube: { mod: youtube, options: () => ({ privacy: (opts.youtube && opts.youtube.privacy) || "public" }) },
  facebook: { mod: facebook, options: () => ({}) },
};

async function publishPending() {
  const history = fs.existsSync(historyFile) ? JSON.parse(fs.readFileSync(historyFile, "utf8")) : {};
  const saveHistory = () => fs.writeFileSync(historyFile, JSON.stringify(history, null, 2));
  const enabled = Object.keys(PLATFORMS).filter((p) => opts[p] && opts[p].enabled);
  const results = [];

  if (!enabled.length && !simulation) {
    console.log("ℹ️  Aucune plateforme activée dans config.json (publish.youtube.enabled / publish.facebook.enabled).");
    return results;
  }
  const targets = simulation ? Object.keys(PLATFORMS) : enabled;

  // Vidéos de la plus ancienne à la plus récente
  const metas = fs.existsSync(outDir)
    ? fs.readdirSync(outDir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(fs.readFileSync(path.join(outDir, f), "utf8")))
    : [];
  metas.sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const perRun = opts.perRun || 1;
  for (const platform of targets) {
    const { mod, options } = PLATFORMS[platform];
    const pending = metas.filter((m) => !(history[m.id] && history[m.id][platform] && history[m.id][platform].createdAt === m.createdAt)).slice(0, perRun);
    for (const meta of pending) {
      const file = path.join(outDir, meta.video);
      if (simulation) {
        console.log(`\n[SIMULATION] ${platform} ← ${meta.video}\nTitre : ${meta.title}\n${meta.description}\n`);
        results.push({ platform, id: meta.id, status: "simulation" });
        continue;
      }
      if (!mod.isConfigured()) {
        console.log(`⚠️  ${platform} activé mais pas encore connecté (voir le guide de configuration).`);
        results.push({ platform, id: meta.id, status: "non connecté" });
        break;
      }
      try {
        console.log(`📤 ${platform} ← ${meta.video}`);
        const r = await mod.upload(file, meta, options());
        history[meta.id] = { ...(history[meta.id] || {}), [platform]: { ...r, createdAt: meta.createdAt, at: new Date().toISOString() } };
        saveHistory();
        console.log(`✅ ${platform} : ${r.url}`);
        results.push({ platform, id: meta.id, status: "publié", url: r.url });
      } catch (e) {
        console.error(`❌ ${platform} : ${e.message}`);
        results.push({ platform, id: meta.id, status: "erreur", error: e.message });
      }
    }
  }
  return results;
}

module.exports = { publishPending };

if (require.main === module) {
  publishPending().catch((e) => {
    console.error("❌", e.message);
    process.exit(1);
  });
}
