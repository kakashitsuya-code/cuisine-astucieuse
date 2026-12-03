// Client minimal de l'API officielle d'Amazon pour les partenaires (« Creators API »,
// qui remplace la PA-API 5 fermée en mai 2026). Sans dépendance : simple fetch.
//
// Accès : variables AMAZON_CLIENT_ID et AMAZON_CLIENT_SECRET (coffre-fort GitHub)
// ou, à défaut, le fichier secrets/amazon.json { "clientId": "...", "clientSecret": "..." }.
// Ces identifiants se créent dans Amazon Partenaires > Outils > Creators API.
const fs = require("fs");
const path = require("path");

const API = "https://creatorsapi.amazon/catalog/v1";
// Identifiants de la région Europe (version 3.2). Modifiable si Amazon indique une autre adresse.
const TOKEN_URL = process.env.AMAZON_TOKEN_URL || "https://api.amazon.co.uk/auth/o2/token";
const RESOURCES = ["itemInfo.title", "images.primary.large", "offersV2.listings.price"];

function credentials() {
  if (process.env.AMAZON_CLIENT_ID && process.env.AMAZON_CLIENT_SECRET) {
    return { clientId: process.env.AMAZON_CLIENT_ID, clientSecret: process.env.AMAZON_CLIENT_SECRET };
  }
  const f = path.join(__dirname, "..", "secrets", "amazon.json");
  if (fs.existsSync(f)) {
    const c = JSON.parse(fs.readFileSync(f, "utf8"));
    if (c.clientId && c.clientSecret) return c;
  }
  return null;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function createClient({ clientId, clientSecret, partnerTag, marketplace }) {
  let token = null;
  let tokenUntil = 0;
  let lastCall = 0;

  async function getToken() {
    if (token && Date.now() < tokenUntil) return token;
    const res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ grant_type: "client_credentials", client_id: clientId, client_secret: clientSecret, scope: "creatorsapi::default" }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.access_token) throw new Error(`connexion refusée par Amazon (${res.status}) ${data.error_description || data.error || ""}`.trim());
    token = data.access_token;
    tokenUntil = Date.now() + ((data.expires_in || 3600) - 120) * 1000;
    return token;
  }

  async function call(operation, body, retry = true) {
    // 1 requête par seconde au maximum (limite des nouveaux comptes)
    const wait = lastCall + 1100 - Date.now();
    if (wait > 0) await sleep(wait);
    lastCall = Date.now();
    const res = await fetch(`${API}/${operation}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${await getToken()}`, "Content-Type": "application/json", "x-marketplace": marketplace },
      body: JSON.stringify({ partnerTag, marketplace, resources: RESOURCES, ...body }),
    });
    if (res.status === 429 && retry) {
      await sleep(5000);
      return call(operation, body, false);
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const e = (data.errors && data.errors[0]) || {};
      throw new Error(`${operation} : ${res.status} ${e.code || ""} ${e.message || ""}`.trim());
    }
    return data;
  }

  // Transforme un article de l'API en données affichables sur le site.
  function toLive(item) {
    const listing = item.offersV2 && item.offersV2.listings && item.offersV2.listings[0];
    const money = listing && listing.price && listing.price.money;
    const image = item.images && item.images.primary && item.images.primary.large;
    return {
      asin: item.asin,
      title: item.itemInfo && item.itemInfo.title ? item.itemInfo.title.displayValue : null,
      image: image ? image.url : null,
      price: money && money.currency === "EUR" && typeof money.amount === "number" ? money.amount : null,
      url: item.detailPageURL || null,
      fetchedAt: new Date().toISOString(),
    };
  }

  return {
    async getItems(asins) {
      const data = await call("getItems", { itemIds: asins, itemIdType: "ASIN" });
      return ((data.itemResults && data.itemResults.items) || []).map(toLive);
    },
    async searchFirst(keywords) {
      const data = await call("searchItems", { keywords, itemCount: 1, searchIndex: "HomeAndKitchen" });
      const item = data.searchResult && data.searchResult.items && data.searchResult.items[0];
      return item ? toLive(item) : null;
    },
  };
}

module.exports = { credentials, createClient };
