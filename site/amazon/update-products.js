// Met à jour les vraies photos et les vrais prix des produits depuis l'API officielle d'Amazon.
// Sans identifiants, ne fait rien : le site affiche alors des gammes de budget.
//
//   node amazon/update-products.js
//
// - Produit sans ASIN : on cherche le premier résultat pour ses mots-clés et on garde son ASIN.
// - Produit avec ASIN : on relit sa fiche (10 produits par requête).
// Le site n'affiche un prix que s'il a moins de 24 h (règle d'Amazon) ; au-delà, il revient au budget.
const fs = require("fs");
const path = require("path");
const { credentials, createClient } = require("./creators");

const root = path.join(__dirname, "..");
const productsFile = path.join(root, "data", "products.json");
const config = JSON.parse(fs.readFileSync(path.join(root, "config.json"), "utf8"));

(async () => {
  const creds = credentials();
  if (!creds) {
    console.log("ℹ️ API Amazon non connectée : le site affiche des gammes de budget.");
    return;
  }
  const client = createClient({ ...creds, partnerTag: config.affiliateTag, marketplace: config.amazonDomain });
  const products = JSON.parse(fs.readFileSync(productsFile, "utf8"));
  let updated = 0, found = 0, failed = 0;
  const save = () => fs.writeFileSync(productsFile, JSON.stringify(products, null, 2) + "\n");

  try {
    // 1. Produits déjà reliés à un ASIN : par paquets de 10
    const withAsin = products.filter((p) => p.asin);
    for (let i = 0; i < withAsin.length; i += 10) {
      const batch = withAsin.slice(i, i + 10);
      const items = await client.getItems(batch.map((p) => p.asin));
      for (const p of batch) {
        const live = items.find((it) => it.asin === p.asin);
        if (live) { p.live = live; updated++; } else failed++;
      }
    }
    // 2. Produits sans ASIN : une recherche chacun
    for (const p of products.filter((x) => !x.asin)) {
      try {
        const live = await client.searchFirst(p.search || p.name);
        if (live && live.asin) { p.asin = live.asin; p.live = live; found++; } else failed++;
      } catch (e) {
        failed++;
        console.log(`⚠️ ${p.id} : ${e.message}`);
      }
    }
  } catch (e) {
    save();
    console.log(`⚠️ API Amazon : ${e.message}. Les produits non mis à jour affichent leur budget.`);
    return;
  }
  save();
  console.log(`🛒 Amazon : ${updated} produit(s) mis à jour, ${found} nouveau(x) ASIN, ${failed} sans résultat.`);
})();
