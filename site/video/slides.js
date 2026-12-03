// Dessine les images de la vidéo (format vertical 1080x1920) avec le navigateur Edge déjà installé.
// Chaque image = le visuel de la scène + le morceau de sous-titre en cours.
const fs = require("fs");
const path = require("path");

const BROWSERS = [
  process.env.CHROME_PATH,
  "/usr/bin/google-chrome",
  "/usr/bin/chromium-browser",
  "/usr/bin/chromium",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
];

const esc = (s = "") =>
  String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// Découpe la voix off en morceaux courts pour les sous-titres.
function captionChunks(text, maxWords = 5) {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const chunks = [];
  let cur = [];
  for (const w of words) {
    cur.push(w);
    if (cur.length >= maxWords || /[.!?]$/.test(w)) {
      chunks.push(cur.join(" "));
      cur = [];
    }
  }
  if (cur.length) chunks.push(cur.join(" "));
  return chunks;
}

const THEMES = {
  hook: ["#e2672a", "#f6a04d"],
  product: ["#fff3e8", "#ffe0c7"],
  benefit: ["#e8f6ee", "#cdeedb"],
  honest: ["#fff6dc", "#ffe9a8"],
  price: ["#2b2118", "#4a382a"],
  cta: ["#e2672a", "#c2481a"],
  rank: ["#fff3e8", "#ffe0c7"],
};
const DARK = new Set(["hook", "price", "cta"]);

function frameHtml(scene, caption, progress, brand) {
  const [c1, c2] = THEMES[scene.kind] || THEMES.product;
  const dark = DARK.has(scene.kind);
  const ink = dark ? "#ffffff" : "#2b2118";
  const badge =
    scene.kind === "rank" ? `<div class="rank">#${scene.rank}</div>` :
    scene.kind === "benefit" ? `<div class="rank small">${scene.index}</div>` : "";
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  * { margin: 0; box-sizing: border-box; }
  body { width: 1080px; height: 1920px; overflow: hidden; font-family: "Segoe UI", "Noto Sans", "DejaVu Sans", system-ui, sans-serif;
    background: linear-gradient(160deg, ${c1}, ${c2}); color: ${ink}; position: relative; }
  .bar { position: absolute; top: 0; left: 0; height: 14px; width: ${Math.round(progress * 100)}%; background: ${dark ? "#fff" : "#e2672a"}; }
  .brand { position: absolute; top: 70px; width: 100%; text-align: center; font-size: 40px; font-weight: 700; opacity: .75; }
  .ad { position: absolute; top: 130px; width: 100%; text-align: center; font-size: 30px; font-weight: 600; opacity: .7; }
  .stage { position: absolute; top: 230px; left: 80px; right: 80px; height: 1000px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 40px; }
  .emoji { font-size: 340px; line-height: 1; filter: drop-shadow(0 30px 40px rgba(0,0,0,.18)); font-family: "Segoe UI Emoji", "Noto Color Emoji", sans-serif; }
  .photo { position: relative; width: 900px; height: 640px; border-radius: 44px; overflow: hidden; box-shadow: 0 30px 60px rgba(0,0,0,.25); flex: none; }
  .photo img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .photo span { position: absolute; left: 22px; bottom: 20px; background: rgba(20,14,10,.65); color: #fff; font-size: 26px; font-weight: 600; padding: 6px 16px; border-radius: 12px; }
  .title { font-size: ${scene.title.length > 40 ? 76 : 92}px; font-weight: 800; line-height: 1.12; }
  .subtitle { font-size: 50px; font-weight: 500; opacity: .85; line-height: 1.3; }
  .rank { position: absolute; top: -10px; left: 0; background: #e2672a; color: #fff; font-size: 110px; font-weight: 900; padding: 10px 44px; border-radius: 40px; }
  .rank.small { font-size: 80px; padding: 6px 36px; background: #2f7d4f; }
  .caption { position: absolute; bottom: 330px; left: 70px; right: 70px; text-align: center; }
  .caption span { display: inline; font-size: 72px; font-weight: 900; line-height: 1.35; color: #fff;
    background: rgba(20,14,10,.82); padding: 8px 26px; border-radius: 22px; box-decoration-break: clone; -webkit-box-decoration-break: clone; }
  </style></head><body>
  <div class="bar"></div>
  <div class="brand">🍴 ${esc(brand)}</div>
  <div class="ad">Publicité · liens affiliés</div>
  <div class="stage">
    ${badge}
    ${scene.image ? `<div class="photo"><img src="${esc(scene.image)}"><span>Photo d'illustration</span></div>` : `<div class="emoji">${scene.emoji}</div>`}
    <div class="title">${esc(scene.title)}</div>
    ${scene.subtitle ? `<div class="subtitle">${esc(scene.subtitle)}</div>` : ""}
  </div>
  <div class="caption"><span>${esc(caption)}</span></div>
  </body></html>`;
}

// Rend toutes les images. `timeline` = [{ scene, caption, start, duration }]
async function renderFrames(timeline, total, dir, brand) {
  const executablePath = BROWSERS.find((b) => b && fs.existsSync(b));
  if (!executablePath) throw new Error("Aucun navigateur Edge ou Chrome trouvé.");
  const puppeteer = (await import("puppeteer-core")).default;
  const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--hide-scrollbars", "--no-sandbox"] });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1080, height: 1920 });
    const files = [];
    for (let i = 0; i < timeline.length; i++) {
      const t = timeline[i];
      await page.setContent(frameHtml(t.scene, t.caption, (t.start + t.duration) / total, brand), { waitUntil: t.scene.image ? "networkidle0" : "load", timeout: 30000 }).catch(() => {});
      const file = path.join(dir, `frame-${String(i).padStart(3, "0")}.png`);
      await page.screenshot({ path: file });
      files.push(file);
    }
    return files;
  } finally {
    await browser.close();
  }
}

module.exports = { captionChunks, renderFrames };
