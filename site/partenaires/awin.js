// Importe les catalogues (« flux produits ») des marques partenaires sur Awin :
// vraies photos, vrais prix et liens affiliés, fournis par les marques elles-mêmes.
//
//   node partenaires/awin.js
//
// Accès : la variable AWIN_FEEDS (coffre-fort GitHub) contient une ou plusieurs adresses de
// téléchargement de flux, une par ligne. À défaut : secrets/awin.json { "feeds": ["https://..."] }.
// Ces adresses contiennent votre clé Awin : elles ne doivent jamais être publiées.
// Où les trouver : Awin > Boîte à outils > Flux de produits (Create-a-Feed), format CSV.
//
// Résultat : data/partenaires.json, lu par build.js. Sans accès, ne fait rien.
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const root = path.join(__dirname, "..");
const outFile = path.join(root, "data", "partenaires.json");
const config = JSON.parse(fs.readFileSync(path.join(root, "config.json"), "utf8"));
const opts = { maxPerMerchant: 40, maxPrice: 600, exclude: [], ...(config.awin || {}) };

// Rangement automatique dans les rayons du site, d'après le nom et la catégorie du produit.
// L'ordre compte : le premier rayon qui correspond l'emporte.
const RAYONS = [
  ["cafe-boissons", ["cafe", "cafetiere", "expresso", "espresso", "the ", "theiere", "bouilloire", "mousseur", "blender", "extracteur", "centrifugeuse", "jus", "smoothie", "carafe", "gourde", "bouteille isotherme", "machine a cafe", "broyeur a cafe"]],
  ["patisserie", ["patisserie", "robot patissier", "batteur", "fouet", "moule", "rouleau a patisserie", "douille", "cercle", "balance", "pate a"]],
  ["cuisson", ["poele", "casserole", "cocotte", "faitout", "sauteuse", "wok", "friteuse", "air fryer", "four", "grill", "plancha", "gaufrier", "crepiere", "cuiseur", "autocuiseur", "multicuiseur", "grille-pain", "toaster", "raclette", "fondue", "barbecue", "croque"]],
  ["preparation", ["couteau", "mandoline", "rape", "eplucheur", "hachoir", "planche a decouper", "mixeur", "robot", "hachoir", "presse", "ciseaux", "essoreuse", "ustensile", "spatule", "louche", "mortier"]],
  ["rangement", ["boite", "bocal", "conservation", "rangement", "sous vide", "sous-vide", "range", "porte-epices", "pot a"]],
  ["nettoyage", ["vaisselle", "eponge", "nettoyage", "egouttoir", "poubelle", "lavette", "torchon"]],
];
const norm = (s = "") => " " + String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "") + " ";

function rayon(text) {
  const t = norm(text);
  // Mot entier (pluriel en s ou x accepté) : « four » ne doit pas trouver « fourchette ».
  const has = (w) => new RegExp(`(^|[^a-z])${w.trim().replace(/[-]/g, "[- ]?")}(s|x)?([^a-z]|$)`).test(t);
  for (const [id, words] of RAYONS) if (words.some(has)) return id;
  return null;
}

// Lecteur CSV : guillemets, retours à la ligne dans les champs, séparateur , ; | ou tabulation.
function parseCsv(text) {
  const first = text.slice(0, text.indexOf("\n"));
  const sep = ["\t", "|", ";", ","].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  const head = rows.shift().map((h) => h.trim().toLowerCase());
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] || "").trim()])));
}

function feedUrls() {
  if (process.env.AWIN_FEEDS) return process.env.AWIN_FEEDS.split(/\s+/).filter(Boolean);
  const f = path.join(root, "secrets", "awin.json");
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8")).feeds || [];
  return [];
}

async function download(url) {
  if (!/^https?:\/\//.test(url)) return fs.readFileSync(url); // fichier local (tests)
  const res = await fetch(url);
  if (!res.ok) throw new Error(`téléchargement refusé (${res.status})`);
  return Buffer.from(await res.arrayBuffer());
}

const num = (s) => {
  const n = parseFloat(String(s || "").replace(/[^\d.,]/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
const slug = (s) => norm(s).trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

function toProduct(r, updatedAt) {
  const name = r.product_name;
  const link = r.aw_deep_link;
  const image = r.merchant_image_url || r.aw_image_url || r.large_image;
  const price = num(r.search_price || r.display_price || r.store_price);
  const currency = (r.currency || "EUR").toUpperCase();
  const merchant = r.merchant_name || "Marque partenaire";
  if (!name || !link || !/^https:\/\//.test(image || "") || !price || currency !== "EUR") return null;
  if (price > opts.maxPrice) return null;
  if (/^(0|no|non|false|out of stock)$/i.test(r.in_stock || "")) return null;
  const text = `${name} ${r.merchant_category || ""} ${r.category_name || ""}`;
  if (opts.exclude.some((w) => norm(text).includes(norm(w).trim()))) return null;
  const category = rayon(text);
  if (!category) return null; // hors sujet pour un site de cuisine
  return {
    id: `${slug(merchant)}-${slug(r.aw_product_id || r.merchant_product_id || name)}`,
    name,
    merchant,
    brand: r.brand_name || "",
    category,
    image,
    price,
    delivery: num(r.delivery_cost),
    link,
    updatedAt,
  };
}

(async () => {
  const urls = feedUrls();
  if (!urls.length) {
    console.log("ℹ️ Awin non connecté : aucun produit de marque partenaire.");
    return;
  }
  const previous = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, "utf8")) : [];
  const all = [];
  let failures = 0;
  for (const url of urls) {
    try {
      let buf = await download(url);
      if (buf[0] === 0x1f && buf[1] === 0x8b) buf = zlib.gunzipSync(buf);
      const rows = parseCsv(buf.toString("utf8").replace(/^﻿/, ""));
      const updatedAt = new Date().toISOString();
      const kept = rows.map((r) => toProduct(r, updatedAt)).filter(Boolean);
      // Au plus N produits par marque, en variant les rayons
      const perCat = {};
      for (const p of kept) (perCat[p.category] = perCat[p.category] || []).push(p);
      const mixed = [];
      for (let i = 0; mixed.length < opts.maxPerMerchant; i++) {
        const round = Object.values(perCat).map((l) => l[i]).filter(Boolean);
        if (!round.length) break;
        mixed.push(...round);
      }
      const chosen = mixed.slice(0, opts.maxPerMerchant);
      all.push(...chosen);
      console.log(`🏷️ ${chosen[0] ? chosen[0].merchant : "Flux"} : ${chosen.length} produit(s) retenu(s) sur ${rows.length}.`);
    } catch (e) {
      failures++;
      // On n'écrit jamais l'adresse du flux dans le journal : elle contient la clé.
      console.log(`⚠️ Flux Awin n°${urls.indexOf(url) + 1} : ${e.message}`);
    }
  }
  // Si tout a échoué, on garde la liste précédente plutôt que de vider le site.
  if (!all.length && failures) {
    console.log(`⚠️ Aucun flux lisible : ${previous.length} produit(s) partenaires conservés de la veille.`);
    return;
  }
  const unique = [...new Map(all.map((p) => [p.id, p])).values()];
  fs.writeFileSync(outFile, JSON.stringify(unique, null, 2) + "\n");
  console.log(`🏷️ Awin : ${unique.length} produit(s) de marques partenaires.`);
})();
