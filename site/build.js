// Générateur du site : lit les fichiers de data/ et produit le site complet dans dist/.
// Aucune dépendance : lancer avec `node build.js`.
// Le site est pensé pour le public français : typographie, prix TTC, mentions légales (LCEN),
// confidentialité (RGPD), référencement Google France.
const fs = require("fs");
const path = require("path");

const root = __dirname;
const read = (f) => JSON.parse(fs.readFileSync(path.join(root, f), "utf8"));
const config = read("config.json");
const categories = read("data/categories.json");
const products = read("data/products.json");
const guides = read("data/guides.json");
const out = path.join(root, "dist");
const siteUrl = config.siteUrl.replace(/\/$/, "");

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const NBSP = " "; // espace insécable
const NNBSP = " "; // espace fine insécable
const euro = (n) => n.toFixed(2).replace(".", ",") + NBSP + "€";
const today = new Date();
const dateFr = (d) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
const dateCourte = (d) => d.toLocaleDateString("fr-FR");
const byId = Object.fromEntries(products.map((p) => [p.id, p]));
const catById = Object.fromEntries(categories.map((c) => [c.id, c]));

// Typographie française : espace fine insécable avant : ; ! ? et à l'intérieur des guillemets « ».
function typo(text) {
  return text
    .replace(/ ([:;!?»])/g, NNBSP + "$1")
    .replace(/« /g, "«" + NNBSP)
    .replace(/(\d) €/g, "$1" + NBSP + "€");
}
// Appliquée uniquement au texte visible (pas aux balises ni aux liens).
const frenchify = (html) => html.replace(/>([^<]+)</g, (m, t) => ">" + typo(t) + "<");

// Lien affilié : une recherche Amazon avec votre identifiant partenaire.
// Quand l'API produits sera disponible, le robot remplira "asin" et le lien pointera vers la fiche exacte.
function affiliateLink(p) {
  const tag = encodeURIComponent(config.affiliateTag);
  if (p.asin) return `https://${config.amazonDomain}/dp/${p.asin}?tag=${tag}`;
  return `https://${config.amazonDomain}/s?k=${encodeURIComponent(p.search)}&tag=${tag}`;
}

function buyButton(p, label = "Voir le prix sur Amazon.fr") {
  return `<a class="btn" href="${esc(affiliateLink(p))}" target="_blank" rel="sponsored nofollow noopener">${label} →</a>`;
}

// Tant que les prix ne viennent pas de l'API Amazon, ce sont des estimations : on l'indique clairement.
const priceNote = `Prix TTC indicatifs (estimation au ${dateCourte(today)}). Le prix exact et à jour est affiché sur Amazon.fr.`;

function jsonLd(obj) {
  return `<script type="application/ld+json">${JSON.stringify(obj)}</script>`;
}
function breadcrumbLd(items) {
  return jsonLd({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map(([name, url], i) => ({ "@type": "ListItem", position: i + 1, name, item: siteUrl + "/" + url })),
  });
}

function layout({ title, description, body, page, depth = 0, head = "" }) {
  const base = depth ? "../".repeat(depth) : "./";
  const demo = config.demo
    ? `<div class="demo">Site de démonstration : les produits et les prix sont des exemples, ils seront remplacés automatiquement par le robot.</div>`
    : "";
  const canonical = `${siteUrl}/${page === "index.html" ? "" : page}`;
  return `<!doctype html>
<html lang="fr-FR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:locale" content="fr_FR">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(config.siteName)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
<link rel="stylesheet" href="${base}style.css">
${head}
</head>
<body>
${demo}
<header class="top">
  <div class="wrap top-inner">
    <a class="logo" href="${base}index.html">🍴 ${esc(config.siteName)}</a>
    <nav>
      <a href="${base}index.html#guides">Guides d'achat</a>
      <a href="${base}index.html#categories">Catégories</a>
      <a href="${base}a-propos.html">Qui sommes-nous ?</a>
    </nav>
  </div>
</header>
<p class="disclosure wrap">Publicité : ce site contient des liens affiliés. En tant que Partenaire Amazon, nous réalisons un bénéfice sur les achats remplissant les conditions requises, sans aucun surcoût pour vous.</p>
<main class="wrap">
${body}
</main>
<footer class="foot">
  <div class="wrap foot-grid">
    <div>
      <p><strong>${esc(config.siteName)}</strong></p>
      <p class="small">${esc(config.tagline)}. Des guides d'achat indépendants pour équiper votre cuisine sans vous ruiner.</p>
    </div>
    <div>
      <p><strong>Informations</strong></p>
      <p class="small"><a href="${base}a-propos.html">Qui sommes-nous ?</a><br><a href="${base}mentions-legales.html">Mentions légales</a><br><a href="${base}confidentialite.html">Politique de confidentialité</a><br><a href="mailto:${esc(config.contactEmail)}">Nous contacter</a></p>
    </div>
    <div>
      <p><strong>Bon à savoir</strong></p>
      <p class="small">Prix TTC indicatifs, en euros. Livraison, retours et service client sont assurés par le vendeur (Amazon.fr). Ce site ne dépose aucun cookie.</p>
    </div>
  </div>
  <p class="wrap small copyright">© ${today.getFullYear()} ${esc(config.siteName)} · Amazon et le logo Amazon sont des marques d'Amazon.com, Inc. ou de ses filiales.</p>
</footer>
</body>
</html>`;
}

function productCard(p, base) {
  return `<article class="card">
  <a class="card-link" href="${base}produits/${p.id}.html">
    <div class="thumb">${p.emoji}</div>
    <h3>${esc(p.name)}</h3>
  </a>
  <p>${esc(p.short)}</p>
  <div class="card-foot">
    <span class="price">env. ${euro(p.price)}</span>
    <span class="score" title="Note de la rédaction">${p.score.toFixed(1).replace(".", ",")}/10</span>
  </div>
  ${buyButton(p, "Voir le prix")}
</article>`;
}

function guideCard(g, base) {
  return `<a class="guide-card" href="${base}guides/${g.id}.html">
  <span class="guide-emoji">${g.emoji}</span>
  <span><strong>${esc(g.title)}</strong><br><span class="muted">${esc(g.short)}</span></span>
</a>`;
}

const trustStrip = `<ul class="trust">
  <li>🇫🇷 Livraison en France par Amazon.fr</li>
  <li>↩️ Retours gérés par le vendeur</li>
  <li>💶 Prix TTC en euros</li>
  <li>🧑‍🍳 Sélection indépendante</li>
</ul>`;

const pages = [];
function write(rel, html) {
  const file = path.join(out, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, frenchify(html));
  pages.push(rel);
}

// ---------- Pages ----------
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.copyFileSync(path.join(root, "style.css"), path.join(out, "style.css"));

// Accueil
const top = [...products].sort((a, b) => b.score - a.score).slice(0, 8);
write(
  "index.html",
  layout({
    title: `${config.siteName} : guides d'achat et gadgets de cuisine malins`,
    description: `${config.tagline}. Comparatifs, tops et avis sur les ustensiles de cuisine à petit prix, disponibles en France.`,
    page: "index.html",
    head: jsonLd({ "@context": "https://schema.org", "@type": "WebSite", name: config.siteName, url: siteUrl, inLanguage: "fr-FR" }),
    body: `
<section class="hero">
  <h1>${esc(config.tagline)}</h1>
  <p>Nous sélectionnons les ustensiles et gadgets de cuisine qui font vraiment gagner du temps, de la place et de l'argent. Des guides clairs, des avis honnêtes, des petits prix, livrés partout en France.</p>
  <a class="btn btn-big" href="#guides">Voir nos guides d'achat</a>
</section>
${trustStrip}

<section id="guides">
  <h2>Nos guides d'achat</h2>
  <div class="guides">${guides.map((g) => guideCard(g, "./")).join("")}</div>
</section>

<section>
  <h2>Les mieux notés par la rédaction</h2>
  <div class="grid">${top.map((p) => productCard(p, "./")).join("")}</div>
  <p class="small">${priceNote}</p>
</section>

<section id="categories">
  <h2>Par catégorie</h2>
  <div class="cats">${categories
    .map((c) => `<a class="cat" href="categories/${c.id}.html"><span>${c.emoji}</span><strong>${esc(c.name)}</strong><small>${esc(c.description)}</small></a>`)
    .join("")}</div>
</section>`,
  })
);

// Catégories
for (const c of categories) {
  const list = products.filter((p) => p.category === c.id).sort((a, b) => b.score - a.score);
  const page = `categories/${c.id}.html`;
  write(
    page,
    layout({
      title: `${c.name} : notre sélection d'ustensiles · ${config.siteName}`,
      description: c.description,
      page,
      depth: 1,
      head: breadcrumbLd([["Accueil", ""], [c.name, page]]),
      body: `
<p class="crumbs"><a href="../index.html">Accueil</a> › ${esc(c.name)}</p>
<h1>${c.emoji} ${esc(c.name)}</h1>
<p class="lead">${esc(c.description)}</p>
<div class="grid">${list.map((p) => productCard(p, "../")).join("")}</div>
<p class="small">${priceNote}</p>`,
    })
  );
}

// Fiches produits
for (const p of products) {
  const c = catById[p.category];
  const related = products.filter((x) => x.category === p.category && x.id !== p.id).slice(0, 4);
  const inGuides = guides.filter((g) => g.items.some((i) => i.product === p.id));
  const page = `produits/${p.id}.html`;
  write(
    page,
    layout({
      title: `${p.name} : avis et meilleur prix · ${config.siteName}`,
      description: `${p.short} Notre avis, les plus, les moins et le prix sur Amazon.fr.`,
      page,
      depth: 1,
      head: breadcrumbLd([["Accueil", ""], [c.name, `categories/${c.id}.html`], [p.name, page]]),
      body: `
<p class="crumbs"><a href="../index.html">Accueil</a> › <a href="../categories/${c.id}.html">${esc(c.name)}</a> › ${esc(p.name)}</p>
<div class="product">
  <div class="product-thumb">${p.emoji}</div>
  <div>
    <h1>${esc(p.name)}</h1>
    <p class="lead">${esc(p.short)}</p>
    <p><span class="price big">env. ${euro(p.price)}</span> <span class="score">Note de la rédaction : ${p.score.toFixed(1).replace(".", ",")}/10</span></p>
    <p class="small">${priceNote}</p>
    ${buyButton(p)}
  </div>
</div>
${trustStrip}
<h2>Notre avis</h2>
<p>${esc(p.description)}</p>
<div class="proscons">
  <div><h3>👍 Les plus</h3><ul>${p.pros.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
  <div><h3>👎 Les moins</h3><ul>${p.cons.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
</div>
<p>${buyButton(p)}</p>
${inGuides.length ? `<h2>Présent dans nos guides</h2><div class="guides">${inGuides.map((g) => guideCard(g, "../")).join("")}</div>` : ""}
<h2>Dans la même catégorie</h2>
<div class="grid">${related.map((x) => productCard(x, "../")).join("")}</div>`,
    })
  );
}

// Guides
for (const g of guides) {
  const page = `guides/${g.id}.html`;
  write(
    page,
    layout({
      title: `${g.title} (${today.getFullYear()}) · ${config.siteName}`,
      description: `${g.short} Notre classement mis à jour en ${today.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}.`,
      page,
      depth: 1,
      head:
        breadcrumbLd([["Accueil", ""], [g.title, page]]) +
        jsonLd({
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: g.title,
          itemListElement: g.items.map((it, i) => ({ "@type": "ListItem", position: i + 1, url: `${siteUrl}/produits/${it.product}.html` })),
        }),
      body: `
<p class="crumbs"><a href="../index.html">Accueil</a> › Guides d'achat › ${esc(g.title)}</p>
<h1>${g.emoji} ${esc(g.title)}</h1>
<p class="byline">Par la rédaction de ${esc(config.siteName)} · Mis à jour le ${dateFr(today)}</p>
<p class="lead">${esc(g.intro)}</p>
<div class="criteria"><h2>Comment nous avons choisi</h2><ul>${g.criteria.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
<ol class="ranking">
${g.items
  .map((item, i) => {
    const p = byId[item.product];
    return `<li class="rank">
  <div class="rank-num">${i + 1}</div>
  <div class="rank-thumb">${p.emoji}</div>
  <div class="rank-body">
    <p class="badge">${esc(item.badge)}</p>
    <h2><a href="../produits/${p.id}.html">${esc(p.name)}</a></h2>
    <p>${esc(item.why)}</p>
    <p><span class="price">env. ${euro(p.price)}</span></p>
    ${buyButton(p)}
  </div>
</li>`;
  })
  .join("\n")}
</ol>
<p class="small">${priceNote}</p>
<h2>En résumé</h2>
<p>${esc(g.conclusion)}</p>
${trustStrip}`,
    })
  );
}

// ---------- Pages d'information ----------
write(
  "a-propos.html",
  layout({
    title: `Qui sommes-nous ? · ${config.siteName}`,
    description: "Qui nous sommes, comment nous choisissons les produits et comment fonctionne l'affiliation.",
    page: "a-propos.html",
    body: `
<h1>Qui sommes-nous ?</h1>
<p class="lead">${esc(config.siteName)} sélectionne des ustensiles et gadgets de cuisine utiles et abordables, disponibles en France, et publie des guides d'achat pour vous aider à choisir sans perdre de temps.</p>
<h2>Comment nous choisissons les produits</h2>
<p>Nous nous appuyons sur les caractéristiques des produits, leur rapport qualité-prix, leur disponibilité sur Amazon.fr et les retours d'acheteurs. Les notes affichées sont celles de la rédaction : ce ne sont pas des avis clients.</p>
<h2>Comment nous gagnons de l'argent</h2>
<p>Certains liens de ce site sont des liens affiliés. Si vous achetez un produit après avoir cliqué sur l'un d'eux, nous touchons une petite commission du vendeur. <strong>Le prix que vous payez reste exactement le même.</strong> Aucune marque ne paie pour figurer dans nos guides.</p>
<p>En tant que Partenaire Amazon, nous réalisons un bénéfice sur les achats remplissant les conditions requises.</p>
<h2>Une question ?</h2>
<p>Écrivez-nous à <a href="mailto:${esc(config.contactEmail)}">${esc(config.contactEmail)}</a>.</p>`,
  })
);

const h = config.host || {};
write(
  "mentions-legales.html",
  layout({
    title: `Mentions légales · ${config.siteName}`,
    description: "Mentions légales du site.",
    page: "mentions-legales.html",
    body: `
<h1>Mentions légales</h1>
<p class="small">Conformément à l'article 6 de la loi n° 2004-575 du 21 juin 2004 pour la confiance dans l'économie numérique (LCEN).</p>
<h2>Éditeur du site</h2>
<p>${esc(config.ownerName)}<br>Pays : ${esc(config.ownerCountry)}<br>Contact : <a href="mailto:${esc(config.contactEmail)}">${esc(config.contactEmail)}</a></p>
<h2>Directeur de la publication</h2>
<p>${esc(config.ownerName)}</p>
<h2>Hébergeur</h2>
<p>${esc(h.name || "À compléter")}<br>${esc(h.address || "Adresse à compléter")}<br>${esc(h.contact || "Contact à compléter")}</p>
<h2>Propriété intellectuelle</h2>
<p>Les textes et la présentation de ce site sont la propriété de l'éditeur. Les noms de produits et de marques cités appartiennent à leurs propriétaires respectifs. Amazon et le logo Amazon sont des marques d'Amazon.com, Inc. ou de ses filiales.</p>
<h2>Liens affiliés et publicité</h2>
<p>Ce site contient des liens affiliés, notamment vers Amazon.fr. En tant que Partenaire Amazon, nous réalisons un bénéfice sur les achats remplissant les conditions requises. Ces liens n'entraînent aucun surcoût pour l'acheteur.</p>
<h2>Prix et disponibilité</h2>
<p>Les prix sont indiqués TTC, en euros, à titre indicatif : ce sont des estimations qui peuvent différer du prix réel. Seuls le prix et la disponibilité affichés sur le site du vendeur au moment de l'achat font foi. La vente, la livraison, les retours et la garantie relèvent exclusivement du vendeur.</p>
<h2>Données personnelles</h2>
<p>Voir notre <a href="confidentialite.html">politique de confidentialité</a>.</p>`,
  })
);

write(
  "confidentialite.html",
  layout({
    title: `Politique de confidentialité · ${config.siteName}`,
    description: "Comment nous traitons vos données personnelles (RGPD).",
    page: "confidentialite.html",
    body: `
<h1>Politique de confidentialité</h1>
<p class="small">Dernière mise à jour : ${dateFr(today)}</p>
<h2>En résumé</h2>
<p><strong>Ce site ne vous demande aucune donnée personnelle, n'utilise aucun formulaire et ne dépose aucun cookie</strong>, ni de mesure d'audience, ni publicitaire. C'est pourquoi aucun bandeau de consentement n'est affiché.</p>
<h2>Liens vers d'autres sites</h2>
<p>Lorsque vous cliquez sur un lien vers Amazon.fr ou un autre vendeur, vous quittez notre site. Ce vendeur peut alors déposer ses propres cookies, notamment pour attribuer la commission d'affiliation, selon sa propre politique de confidentialité, que nous vous invitons à consulter.</p>
<h2>Nous contacter</h2>
<p>Par courriel, nous ne conservons votre adresse et votre message que le temps nécessaire pour vous répondre. Conformément au Règlement général sur la protection des données (RGPD), vous pouvez demander l'accès, la rectification ou la suppression de ces données en écrivant à <a href="mailto:${esc(config.contactEmail)}">${esc(config.contactEmail)}</a>.</p>
<h2>Réclamation</h2>
<p>Vous pouvez également adresser une réclamation à la CNIL (cnil.fr).</p>`,
  })
);

// ---------- Référencement ----------
fs.writeFileSync(
  path.join(out, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages
  .map((p) => `  <url><loc>${siteUrl}/${p === "index.html" ? "" : p}</loc><lastmod>${today.toISOString().slice(0, 10)}</lastmod></url>`)
  .join("\n")}
</urlset>
`
);
fs.writeFileSync(path.join(out, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`);

console.log(`Site généré dans dist/ : ${products.length} produits, ${categories.length} catégories, ${guides.length} guides, ${pages.length} pages.`);
