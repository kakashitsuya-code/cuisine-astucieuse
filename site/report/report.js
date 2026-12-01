// Rapport après chaque routine :
//  - toujours : la page rapport.html (à ouvrir dans le navigateur) ;
//  - si Telegram est connecté : un message sur votre téléphone.
//
// Connexion Telegram (une seule fois) : voir GUIDE-CONFIGURATION.md, partie 4, puis
//   node report/report.js --connecter-telegram
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const TG_FILE = path.join(root, "secrets", "telegram.json");
const REPORT_FILE = path.join(root, "rapport.html");
const config = JSON.parse(fs.readFileSync(path.join(root, "config.json"), "utf8"));

const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const when = (iso) => new Date(iso).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" });
const PLATFORM = { youtube: "YouTube", facebook: "Facebook" };

// ---------- Message Telegram ----------
function telegramText(run) {
  const lines = [`<b>${esc(config.siteName)}</b> · ${run.ok ? "✅ Routine réussie" : "❌ Routine avec erreurs"}${run.simulation ? " (simulation)" : ""}`];
  lines.push(`🌐 Site : ${run.site ? "mis à jour" : "échec"}`);
  lines.push(`🎬 Vidéo : ${run.video ? esc(run.video) : "aucune"}`);
  if (run.published.length) {
    run.published.forEach((p) => lines.push(`📤 ${PLATFORM[p.platform] || p.platform} : ${esc(p.url)}${p.privacy === "private" ? " (privée)" : ""}`));
  } else {
    lines.push("📤 Rien publié" + (run.simulation ? " (simulation)" : ""));
  }
  run.errors.forEach((e) => lines.push(`⚠️ ${esc(e)}`));
  return lines.join("\n");
}

// Les accès viennent du coffre-fort GitHub (variables d'environnement) ou, à défaut, du dossier secrets/.
function tgAccess() {
  if (process.env.TELEGRAM_BOT_TOKEN) return { botToken: process.env.TELEGRAM_BOT_TOKEN, chatId: process.env.TELEGRAM_CHAT_ID };
  return fs.existsSync(TG_FILE) ? JSON.parse(fs.readFileSync(TG_FILE, "utf8")) : {};
}

async function telegram(method, params) {
  const { botToken } = tgAccess();
  const r = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params || {}),
  });
  const j = await r.json();
  if (!j.ok) throw new Error(`Telegram : ${j.description}`);
  return j.result;
}

function telegramReady() {
  const a = tgAccess();
  return !!(a.botToken && a.chatId);
}

async function connectTelegram() {
  if (!fs.existsSync(TG_FILE)) throw new Error('Créez secrets/telegram.json avec { "botToken": "..." } (voir le guide).');
  const data = JSON.parse(fs.readFileSync(TG_FILE, "utf8"));
  const updates = await telegram("getUpdates");
  const msg = updates.reverse().find((u) => u.message && u.message.chat);
  if (!msg) throw new Error("Aucun message reçu. Envoyez d'abord « bonjour » à votre bot dans Telegram, puis relancez.");
  data.chatId = msg.message.chat.id;
  fs.writeFileSync(TG_FILE, JSON.stringify(data, null, 2));
  await telegram("sendMessage", { chat_id: data.chatId, text: `✅ ${config.siteName} : les rapports quotidiens arriveront ici.` });
  console.log("✅ Telegram connecté. Un message de test vient de vous être envoyé.");
}

// ---------- Page rapport.html ----------
function reportHtml(runs) {
  const real = runs.filter((r) => !r.simulation);
  const allPublished = real.flatMap((r) => r.published.map((p) => ({ ...p, date: r.date })));
  const okCount = real.filter((r) => r.ok).length;
  const last = runs[runs.length - 1];
  const rows = [...runs].reverse().slice(0, 30).map((r) => `<tr class="${r.ok ? "" : "bad"}">
    <td>${when(r.date)}${r.simulation ? ' <span class="tag">simulation</span>' : ""}</td>
    <td>${r.ok ? "✅" : "❌"}</td>
    <td>${r.video ? esc(r.video) : "—"}</td>
    <td>${r.published.length ? r.published.map((p) => `<a href="${esc(p.url)}">${PLATFORM[p.platform] || p.platform}</a>${p.privacy === "private" ? " (privée)" : ""}`).join(" · ") : "—"}</td>
    <td class="err">${r.errors.map(esc).join("<br>") || ""}</td></tr>`).join("");
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rapport · ${esc(config.siteName)}</title><style>
body{font-family:system-ui,"Segoe UI",sans-serif;background:#fffaf4;color:#2b2118;margin:0;padding:32px 20px}
.wrap{max-width:1100px;margin:0 auto}h1{margin:0 0 4px}.muted{color:#7a6a5c}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;margin:24px 0}
.stat{background:#fff;border:1px solid #eadfd2;border-radius:14px;padding:16px}.stat b{display:block;font-size:30px}
table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #eadfd2;border-radius:14px;overflow:hidden;font-size:14px}
th,td{text-align:left;padding:10px 12px;border-bottom:1px solid #f1e8dd;vertical-align:top}th{background:#fdeee2}
tr.bad td{background:#fff3f0}.err{color:#a3341a;font-size:13px}.tag{background:#eee;border-radius:6px;padding:1px 6px;font-size:12px}
a{color:#b94c17}</style></head><body><div class="wrap">
<h1>📊 Rapport de ${esc(config.siteName)}</h1>
<p class="muted">Dernière exécution : ${last ? when(last.date) + (last.ok ? " ✅" : " ❌") : "aucune"}</p>
<div class="stats">
<div class="stat"><b>${real.length}</b><span class="muted">routines exécutées</span></div>
<div class="stat"><b>${okCount}</b><span class="muted">sans erreur</span></div>
<div class="stat"><b>${real.filter((r) => r.video).length}</b><span class="muted">vidéos fabriquées</span></div>
<div class="stat"><b>${allPublished.length}</b><span class="muted">publications</span></div>
</div>
<table><thead><tr><th>Date</th><th>État</th><th>Vidéo</th><th>Publiée sur</th><th>Problèmes</th></tr></thead><tbody>${rows || '<tr><td colspan="5">Aucune exécution pour le moment.</td></tr>'}</tbody></table>
<p class="muted">Les ventes et commissions se consultent sur votre tableau de bord Amazon Partenaires.</p>
</div></body></html>`;
}

async function sendReport(run, runs) {
  fs.writeFileSync(REPORT_FILE, reportHtml(runs));
  const where = ["rapport.html"];
  if (telegramReady()) {
    const { chatId } = tgAccess();
    await telegram("sendMessage", { chat_id: chatId, text: telegramText(run), parse_mode: "HTML", disable_web_page_preview: true });
    where.push("Telegram");
  }
  return where.join(" + ");
}

module.exports = { sendReport };

if (require.main === module && process.argv.includes("--connecter-telegram")) {
  connectTelegram().catch((e) => {
    console.error("❌", e.message);
    process.exit(1);
  });
}
