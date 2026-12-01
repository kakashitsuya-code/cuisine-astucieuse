// Publication de Reels sur une Page Facebook via l'API officielle de Meta (Graph API).
//
// Configuration (une seule fois) :
//   1. Remplir secrets/facebook-setup.json avec { "appId", "appSecret", "userToken" } (voir le guide)
//   2. Lancer : node publish/facebook.js --connecter
//      -> le script obtient un jeton de Page durable et l'enregistre dans secrets/facebook.json
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const SECRETS = path.join(root, "secrets");
const SETUP_FILE = path.join(SECRETS, "facebook-setup.json");
const PAGE_FILE = path.join(SECRETS, "facebook.json");
const config = JSON.parse(fs.readFileSync(path.join(root, "config.json"), "utf8"));
const V = (config.publish && config.publish.graphVersion) || "v23.0";
const GRAPH = `https://graph.facebook.com/${V}`;

// Les accès viennent du coffre-fort GitHub (variables d'environnement) ou, à défaut, du dossier secrets/.
function pageAccess() {
  if (process.env.FACEBOOK_PAGE_ID && process.env.FACEBOOK_PAGE_TOKEN) return { pageId: process.env.FACEBOOK_PAGE_ID, pageToken: process.env.FACEBOOK_PAGE_TOKEN };
  return JSON.parse(fs.readFileSync(PAGE_FILE, "utf8"));
}

function isConfigured() {
  return !!(process.env.FACEBOOK_PAGE_ID && process.env.FACEBOOK_PAGE_TOKEN) || fs.existsSync(PAGE_FILE);
}

async function graph(method, url, params = {}) {
  const r = await fetch(url + (method === "GET" ? "?" + new URLSearchParams(params) : ""), {
    method,
    body: method === "GET" ? undefined : new URLSearchParams(params),
  });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(`Facebook : ${(j.error && j.error.message) || r.status}`);
  return j;
}

// ---------- Connexion unique : jeton utilisateur court -> jeton de Page durable ----------
async function connect() {
  if (!fs.existsSync(SETUP_FILE)) throw new Error("secrets/facebook-setup.json manquant (voir le guide de configuration).");
  const { appId, appSecret, userToken, pageName } = JSON.parse(fs.readFileSync(SETUP_FILE, "utf8"));
  const long = await graph("GET", `${GRAPH}/oauth/access_token`, {
    grant_type: "fb_exchange_token", client_id: appId, client_secret: appSecret, fb_exchange_token: userToken,
  });
  const pages = await graph("GET", `${GRAPH}/me/accounts`, { access_token: long.access_token, fields: "id,name,access_token" });
  if (!pages.data.length) throw new Error("Aucune Page Facebook trouvée sur ce compte.");
  const page = pageName ? pages.data.find((p) => p.name === pageName) : pages.data[0];
  if (!page) throw new Error(`Page « ${pageName} » introuvable. Pages disponibles : ${pages.data.map((p) => p.name).join(", ")}`);
  fs.writeFileSync(PAGE_FILE, JSON.stringify({ pageId: page.id, pageName: page.name, pageToken: page.access_token }, null, 2));
  console.log(`✅ Page Facebook « ${page.name} » connectée. Jeton enregistré dans secrets/facebook.json`);
  console.log("Vous pouvez maintenant supprimer secrets/facebook-setup.json.");
}

// ---------- Publication d'un Reel ----------
async function upload(videoFile, meta) {
  const { pageId, pageToken } = pageAccess();
  const size = fs.statSync(videoFile).size;

  // 1. Réserver l'envoi
  const start = await graph("POST", `${GRAPH}/${pageId}/video_reels`, { upload_phase: "start", access_token: pageToken });

  // 2. Envoyer le fichier
  const up = await fetch(`https://rupload.facebook.com/video-upload/${V}/${start.video_id}`, {
    method: "POST",
    headers: { Authorization: `OAuth ${pageToken}`, offset: "0", file_size: String(size) },
    body: fs.readFileSync(videoFile),
  });
  const upJson = await up.json();
  if (!up.ok || !upJson.success) throw new Error(`Facebook (envoi) : ${JSON.stringify(upJson)}`);

  // 3. Publier. Les liens ne sont pas cliquables dans la légende d'un Reel :
  //    on met une légende courte, et les liens dans un commentaire de la Page.
  const caption = `${meta.title.replace(/#shorts/i, "").trim()}\n\n👉 Les liens sont en commentaire.\nPublicité : contient des liens affiliés.\n\n${meta.hashtags.map((h) => "#" + h).join(" ")}`;
  await graph("POST", `${GRAPH}/${pageId}/video_reels`, {
    upload_phase: "finish", video_id: start.video_id, video_state: "PUBLISHED", description: caption, access_token: pageToken,
  });

  // 4. Commentaire avec les liens (non bloquant : la vidéo peut être encore en traitement)
  let comment = "ok";
  for (let i = 0; i < 6; i++) {
    try {
      await graph("POST", `${GRAPH}/${start.video_id}/comments`, { message: meta.description, access_token: pageToken });
      comment = "ok";
      break;
    } catch (e) {
      comment = e.message;
      await new Promise((r) => setTimeout(r, 20000));
    }
  }
  return { id: start.video_id, url: `https://www.facebook.com/reel/${start.video_id}`, comment };
}

module.exports = { upload, isConfigured };

if (require.main === module && process.argv.includes("--connecter")) {
  connect().catch((e) => {
    console.error("❌", e.message);
    process.exit(1);
  });
}
