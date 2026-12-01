// Publication sur YouTube via l'API officielle (YouTube Data API v3).
//
// Configuration (une seule fois) :
//   1. Placer le fichier client OAuth téléchargé depuis Google Cloud dans secrets/youtube-client.json
//   2. Lancer : node publish/youtube.js --connecter
//      -> le navigateur s'ouvre, vous autorisez votre chaîne, le jeton est enregistré dans secrets/youtube-token.json
const fs = require("fs");
const path = require("path");
const http = require("http");
const { execFile } = require("child_process");

const SECRETS = path.join(__dirname, "..", "secrets");
const CLIENT_FILE = path.join(SECRETS, "youtube-client.json");
const TOKEN_FILE = path.join(SECRETS, "youtube-token.json");
const SCOPE = "https://www.googleapis.com/auth/youtube.upload";
const PORT = 8765;
const REDIRECT = `http://127.0.0.1:${PORT}`;

// Les accès viennent du coffre-fort GitHub (variables d'environnement) ou, à défaut, du dossier secrets/.
function client() {
  if (process.env.YOUTUBE_CLIENT_ID) return { id: process.env.YOUTUBE_CLIENT_ID, secret: process.env.YOUTUBE_CLIENT_SECRET };
  if (!fs.existsSync(CLIENT_FILE)) throw new Error("secrets/youtube-client.json manquant (voir le guide de configuration).");
  const raw = JSON.parse(fs.readFileSync(CLIENT_FILE, "utf8"));
  const c = raw.installed || raw.web;
  return { id: c.client_id, secret: c.client_secret };
}

function refreshToken() {
  if (process.env.YOUTUBE_REFRESH_TOKEN) return process.env.YOUTUBE_REFRESH_TOKEN;
  return JSON.parse(fs.readFileSync(TOKEN_FILE, "utf8")).refresh_token;
}

function isConfigured() {
  if (process.env.YOUTUBE_CLIENT_ID && process.env.YOUTUBE_CLIENT_SECRET && process.env.YOUTUBE_REFRESH_TOKEN) return true;
  return fs.existsSync(CLIENT_FILE) && fs.existsSync(TOKEN_FILE);
}

// ---------- Connexion unique ----------
async function connect() {
  const { id, secret } = client();
  const url =
    "https://accounts.google.com/o/oauth2/v2/auth?" +
    new URLSearchParams({ client_id: id, redirect_uri: REDIRECT, response_type: "code", scope: SCOPE, access_type: "offline", prompt: "consent" });

  const code = await new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const q = new URL(req.url, REDIRECT).searchParams;
      if (!q.get("code") && !q.get("error")) return res.end();
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(q.get("code") ? "<h1>C'est bon ! Vous pouvez fermer cette page.</h1>" : "<h1>Autorisation refusée.</h1>");
      server.close();
      q.get("code") ? resolve(q.get("code")) : reject(new Error(q.get("error")));
    });
    server.listen(PORT, "127.0.0.1", () => {
      console.log("Ouverture du navigateur pour autoriser la chaîne YouTube…");
      console.log("Si rien ne s'ouvre, copiez cette adresse dans votre navigateur :\n" + url);
      execFile("cmd.exe", ["/c", "start", "", url]);
    });
  });

  const tok = await tokenRequest({ code, client_id: id, client_secret: secret, redirect_uri: REDIRECT, grant_type: "authorization_code" });
  if (!tok.refresh_token) throw new Error("Google n'a pas renvoyé de jeton durable. Relancez la connexion.");
  fs.mkdirSync(SECRETS, { recursive: true });
  fs.writeFileSync(TOKEN_FILE, JSON.stringify({ refresh_token: tok.refresh_token }, null, 2));
  console.log("✅ Chaîne YouTube connectée. Le jeton est enregistré dans secrets/youtube-token.json");
}

async function tokenRequest(params) {
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", body: new URLSearchParams(params) });
  const j = await r.json();
  if (!r.ok) throw new Error(`Connexion Google refusée : ${j.error_description || j.error}`);
  return j;
}

async function accessToken() {
  const { id, secret } = client();
  const tok = await tokenRequest({ client_id: id, client_secret: secret, refresh_token: refreshToken(), grant_type: "refresh_token" });
  return tok.access_token;
}

// YouTube refuse les caractères < et > dans les titres et descriptions.
const clean = (s, max) => s.replace(/[<>]/g, "").slice(0, max);

// ---------- Envoi d'une vidéo ----------
async function upload(videoFile, meta, { privacy = "public" } = {}) {
  const token = await accessToken();
  const size = fs.statSync(videoFile).size;
  const body = {
    snippet: {
      title: clean(meta.title, 100),
      description: clean(meta.description, 4900),
      tags: meta.hashtags,
      categoryId: "26", // Vie pratique et style
      defaultLanguage: "fr",
      defaultAudioLanguage: "fr",
    },
    status: { privacyStatus: privacy, selfDeclaredMadeForKids: false },
  };

  const start = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json; charset=UTF-8",
      "X-Upload-Content-Type": "video/mp4",
      "X-Upload-Content-Length": String(size),
    },
    body: JSON.stringify(body),
  });
  if (!start.ok) throw new Error(`YouTube (début d'envoi) : ${start.status} ${await start.text()}`);
  const location = start.headers.get("location");

  const put = await fetch(location, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "video/mp4", "Content-Length": String(size) },
    body: fs.readFileSync(videoFile),
  });
  const j = await put.json();
  if (!put.ok) throw new Error(`YouTube (envoi) : ${put.status} ${JSON.stringify(j.error || j)}`);
  return { id: j.id, url: `https://youtube.com/shorts/${j.id}`, privacy: j.status && j.status.privacyStatus };
}

module.exports = { upload, isConfigured };

if (require.main === module && process.argv.includes("--connecter")) {
  connect().catch((e) => {
    console.error("❌", e.message);
    process.exit(1);
  });
}
