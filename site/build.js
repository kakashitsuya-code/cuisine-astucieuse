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
// Produits des marques partenaires (flux Awin), s'ils ont été importés
const partners = fs.existsSync(path.join(root, "data/partenaires.json")) ? read("data/partenaires.json") : [];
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
const priceNote = `Les prix et la disponibilité peuvent changer. Seul le prix affiché sur Amazon.fr au moment de l'achat fait foi.`;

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
<div class="topbar"><div class="wrap">🇫🇷 Livraison en France par Amazon.fr · Prix TTC en euros · Sélection indépendante</div></div>
<header class="top">
  <div class="wrap top-inner">
    <a class="logo" href="${base}index.html"><span class="logo-mark">🍴</span><span>${esc(config.siteName)}</span></a>
    <form class="search" action="${base}recherche.html" method="get" role="search">
      <input type="search" name="q" placeholder="Rechercher un produit, un ustensile…" aria-label="Rechercher un produit" autocomplete="off">
      <button type="submit" aria-label="Lancer la recherche">🔍</button>
    </form>
    <a class="top-link" href="${base}guides/top-5-cadeaux-cuisine-noel.html"><span>🎁</span><small>Idées cadeaux</small></a>
    <a class="top-link" href="${base}index.html#guides"><span>📖</span><small>Guides</small></a>
  </div>
  <nav class="rayons" aria-label="Rayons">
    <div class="wrap rayons-inner">
      ${categories.map((c) => `<a href="${base}categories/${c.id}.html">${c.emoji} ${esc(c.name)}</a>`).join("")}
      <a class="hot" href="${base}index.html#petits-prix">💸 Petits prix</a>
    </div>
  </nav>
</header>
<p class="disclosure wrap">Publicité : ce site contient des liens affiliés. En tant que Partenaire Amazon, nous réalisons un bénéfice sur les achats remplissant les conditions requises${partners.length ? ", ainsi que sur les achats faits chez nos marques partenaires" : ""}, sans aucun surcoût pour vous.</p>
<main class="wrap">
${body}
</main>
<section class="reassurance">
  <div class="wrap reassurance-grid">
    <div><span>🚚</span><strong>Livraison en France</strong><small>Expédiée par Amazon.fr</small></div>
    <div><span>↩️</span><strong>Retours faciles</strong><small>Gérés par le vendeur</small></div>
    <div><span>🧑‍🍳</span><strong>Sélection indépendante</strong><small>Aucune marque ne paie pour figurer ici</small></div>
    <div><span>🔒</span><strong>Paiement sécurisé</strong><small>Directement sur Amazon.fr</small></div>
  </div>
</section>
<footer class="foot">
  <div class="wrap foot-grid">
    <div>
      <p><strong>${esc(config.siteName)}</strong></p>
      <p class="small">${esc(config.tagline)}. Des guides d'achat indépendants pour équiper votre cuisine sans vous ruiner.</p>
    </div>
    <div>
      <p><strong>Nos rayons</strong></p>
      <p class="small">${categories.map((c) => `<a href="${base}categories/${c.id}.html">${esc(c.name)}</a>`).join("<br>")}</p>
    </div>
    <div>
      <p><strong>Informations</strong></p>
      <p class="small"><a href="${base}a-propos.html">Qui sommes-nous ?</a><br><a href="${base}mentions-legales.html">Mentions légales</a><br><a href="${base}confidentialite.html">Politique de confidentialité</a><br><a href="mailto:${esc(config.contactEmail)}">Nous contacter</a></p>
    </div>
    <div>
      <p><strong>Bon à savoir</strong></p>
      <p class="small">Prix en euros TTC, à vérifier sur Amazon.fr. Livraison, retours et service client sont assurés par le vendeur (Amazon.fr). Ce site ne dépose aucun cookie.</p>
    </div>
  </div>
  <p class="wrap small copyright">© ${today.getFullYear()} ${esc(config.siteName)} · Amazon et le logo Amazon sont des marques d'Amazon.com, Inc. ou de ses filiales.</p>
</footer>
<script src="${base}site.js" defer></script>
</body>
</html>`;
}

// Prix façon grande distribution : gros euros, petits centimes.
function priceHtml(n, big = false) {
  const [e, c] = n.toFixed(2).split(".");
  return `<span class="pr${big ? " pr-big" : ""}"><span class="pr-e">${e}</span><span class="pr-c">,${c}${NBSP}€</span></span>`;
}

// ---------- Prix et photos : règles du programme Partenaires Amazon ----------
// Un prix ou une photo Amazon ne s'affiche que s'il vient de l'API officielle (champ p.live, rempli
// par amazon/update-products.js) et date de moins de 24 heures. Sinon : gamme de budget et émoji.
const LIVE_MAX_AGE_MS = 24 * 60 * 60 * 1000;
function live(p) {
  if (!p.live || !p.live.fetchedAt) return null;
  return Date.now() - new Date(p.live.fetchedAt).getTime() < LIVE_MAX_AGE_MS ? p.live : null;
}
// Prix servant aux filtres et au tri : le vrai prix si disponible, sinon l'estimation.
const sortPrice = (p) => (live(p) && live(p).price != null ? live(p).price : p.price);

function budget(n) {
  if (n < 15) return "Moins de 15" + NBSP + "€";
  if (n < 30) return "15 à 30" + NBSP + "€";
  if (n < 60) return "30 à 60" + NBSP + "€";
  if (n < 100) return "60 à 100" + NBSP + "€";
  return "Plus de 100" + NBSP + "€";
}

function priceBlock(p, big = false) {
  const l = live(p);
  if (l && l.price != null) {
    const at = new Date(l.fetchedAt);
    const quand = `${dateCourte(at)} à ${at.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" })}`;
    return `${priceHtml(l.price, big)}<small>Prix Amazon.fr au ${quand}, susceptible de changer</small>`;
  }
  return `<span class="budget${big ? " budget-big" : ""}">Budget : ${budget(p.price)}</span><small>Prix exact sur Amazon.fr</small>`;
}

function picture(p, big = false) {
  const l = live(p);
  if (l && l.image) return `<img src="${esc(l.image)}" alt="${esc(p.name)}" loading="lazy">`;
  // Photo d'ambiance libre de droits (Unsplash) : illustre l'usage, pas le modèle exact vendu.
  if (p.photo) {
    return `<img class="ambiance" src="${esc(p.photo)}?auto=format&fit=crop&w=${big ? 900 : 480}&h=${big ? 600 : 360}&q=70" alt="${esc(p.name)} (photo d'illustration)" loading="lazy"><span class="illu">Photo d'illustration</span>`;
  }
  return p.emoji;
}

// Badges honnêtes : basés sur la note de la rédaction et le prix, jamais de fausse promotion.
function badges(p) {
  const b = [];
  if (p.score >= 9) b.push(`<span class="tag tag-top">⭐ Top rédaction</span>`);
  if (sortPrice(p) < 15) b.push(`<span class="tag tag-low">Petit prix</span>`);
  return b.length ? `<div class="tags">${b.join("")}</div>` : "";
}

function productCard(p, base) {
  const c = catById[p.category];
  return `<article class="card" data-price="${sortPrice(p)}" data-score="${p.score}" data-name="${esc(p.name.toLowerCase())}" data-cat="${p.category}">
  ${badges(p)}
  <a class="card-link" href="${base}produits/${p.id}.html">
    <div class="thumb">${picture(p)}</div>
    <span class="card-cat">${esc(c.name)}</span>
    <h3>${esc(p.name)}</h3>
  </a>
  <p class="card-short">${esc(p.short)}</p>
  <div class="card-rating" title="Note de la rédaction">${"★".repeat(Math.round(p.score / 2))}${"☆".repeat(5 - Math.round(p.score / 2))} <span>${p.score.toFixed(1).replace(".", ",")}/10</span></div>
  <div class="card-price">${priceBlock(p)}</div>
  <a class="btn btn-card" href="${esc(affiliateLink(p))}" target="_blank" rel="sponsored nofollow noopener">Voir l'offre</a>
</article>`;
}

// Rangée horizontale de produits, comme dans les grands sites marchands.
function productRow(id, title, list, base, moreHref) {
  return `<section class="row-section" id="${id}">
  <div class="row-head"><h2>${title}</h2>${moreHref ? `<a href="${moreHref}">Voir tout →</a>` : ""}</div>
  <div class="row-scroller">
    <button class="row-arrow row-prev" type="button" aria-label="Précédent">‹</button>
    <div class="row">${list.map((p) => productCard(p, base)).join("")}</div>
    <button class="row-arrow row-next" type="button" aria-label="Suivant">›</button>
  </div>
</section>`;
}

// ---------- Produits des marques partenaires (flux Awin) ----------
// Photo et prix viennent du catalogue de la marque, relu chaque jour. Au-delà de 3 jours sans
// mise à jour, on n'affiche plus le prix mais une gamme de budget.
const PARTNER_MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;
const partnerFresh = (q) => Date.now() - new Date(q.updatedAt).getTime() < PARTNER_MAX_AGE_MS;
function partnerCard(q) {
  const c = catById[q.category];
  const fresh = partnerFresh(q);
  const price = fresh
    ? `${priceHtml(q.price)}<small>Prix chez ${esc(q.merchant)} au ${new Date(q.updatedAt).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}${q.delivery === 0 ? " · livraison offerte" : ""}</small>`
    : `<span class="budget">Budget : ${budget(q.price)}</span><small>Prix exact chez ${esc(q.merchant)}</small>`;
  return `<article class="card card-partner" data-price="${q.price}" data-score="0" data-name="${esc(q.name.toLowerCase())}" data-cat="${q.category}">
  <div class="tags"><span class="tag tag-brand">${esc(q.merchant)}</span></div>
  <a class="card-link" href="${esc(q.link)}" target="_blank" rel="sponsored nofollow noopener">
    <div class="thumb"><img src="${esc(q.image)}" alt="${esc(q.name)}" loading="lazy"></div>
    <span class="card-cat">${esc(c ? c.name : "")}</span>
    <h3>${esc(q.name)}</h3>
  </a>
  <div class="card-price">${price}</div>
  <a class="btn btn-card" href="${esc(q.link)}" target="_blank" rel="sponsored nofollow noopener">Voir chez ${esc(q.merchant)}</a>
</article>`;
}
function partnerRow(id, title, list) {
  if (!list.length) return "";
  return `<section class="row-section" id="${id}">
  <div class="row-head"><h2>${title}</h2></div>
  <div class="row-scroller">
    <button class="row-arrow row-prev" type="button" aria-label="Précédent">‹</button>
    <div class="row">${list.map(partnerCard).join("")}</div>
    <button class="row-arrow row-next" type="button" aria-label="Suivant">›</button>
  </div>
</section>`;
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
fs.copyFileSync(path.join(root, "site.js"), path.join(out, "site.js"));

// Accueil
// Accueil
const byScore = [...products].sort((a, b) => b.score - a.score);
const noel = guides.find((g) => g.id === "top-5-cadeaux-cuisine-noel");
const gainTemps = guides.find((g) => g.id === "top-5-appareils-gain-de-temps");
const moins15 = guides.find((g) => g.id === "top-5-gadgets-moins-de-15-euros");
const tile = (g, cls, cta) =>
  g ? `<a class="banner ${cls}" href="guides/${g.id}.html"><span class="banner-emoji">${g.emoji}</span><span class="banner-text"><strong>${esc(g.title)}</strong><small>${esc(g.short)}</small><span class="banner-cta">${cta} →</span></span></a>` : "";
write(
  "index.html",
  layout({
    title: `${config.siteName} : guides d'achat et gadgets de cuisine malins`,
    description: `${config.tagline}. Comparatifs, tops et avis sur les ustensiles de cuisine à petit prix, disponibles en France.`,
    page: "index.html",
    head: jsonLd({ "@context": "https://schema.org", "@type": "WebSite", name: config.siteName, url: siteUrl, inLanguage: "fr-FR" }),
    body: `
<h1 class="sr-only">${esc(config.siteName)} : ${esc(config.tagline)}</h1>
<section class="banners">
  ${tile(noel, "banner-main", "Découvrir les idées cadeaux")}
  <div class="banners-side">
    ${tile(gainTemps, "banner-green", "Voir le top")}
    ${tile(moins15, "banner-dark", "Voir les petits prix")}
  </div>
</section>

<section class="rayon-bubbles" id="categories" aria-label="Nos rayons">
  ${categories.map((c) => `<a href="categories/${c.id}.html"><span>${c.emoji}</span>${esc(c.name)}</a>`).join("")}
</section>

${noel ? productRow("cadeaux", "🎁 Idées cadeaux de Noël", noel.items.map((i) => byId[i.product]), "./", `guides/${noel.id}.html`) : ""}
${partnerRow("marques", "🏷️ Chez nos marques partenaires", partners.slice(0, 24))}
${productRow("petits-prix", "💸 Petits prix : moins de 15 €", products.filter((p) => p.price < 15).sort((a, b) => a.price - b.price), "./")}
${productRow("top", "⭐ Les mieux notés par la rédaction", byScore.slice(0, 12), "./")}

<section id="guides">
  <div class="row-head"><h2>📖 Nos guides d'achat</h2></div>
  <div class="guides">${guides.map((g) => guideCard(g, "./")).join("")}</div>
</section>

${categories
  .map((c) => productRow(`rayon-${c.id}`, `${c.emoji} Rayon ${esc(c.name)}`, products.filter((p) => p.category === c.id).sort((a, b) => b.score - a.score), "./", `categories/${c.id}.html`))
  .join("\n")}
<p class="small">${priceNote}</p>`,
  })
);

// Bloc de filtres et de tri, partagé par les rayons et la recherche
const filters = (withCats) => `<aside class="filters">
  <h2>Filtrer</h2>
  <form class="filter-form">
    <fieldset><legend>Prix</legend>
      <label><input type="checkbox" name="prix" value="0-15"> Moins de 15${NBSP}€</label>
      <label><input type="checkbox" name="prix" value="15-30"> De 15 à 30${NBSP}€</label>
      <label><input type="checkbox" name="prix" value="30-60"> De 30 à 60${NBSP}€</label>
      <label><input type="checkbox" name="prix" value="60-99999"> Plus de 60${NBSP}€</label>
    </fieldset>
    <fieldset><legend>Note de la rédaction</legend>
      <label><input type="checkbox" name="note" value="9"> 9/10 et plus</label>
      <label><input type="checkbox" name="note" value="8.5"> 8,5/10 et plus</label>
    </fieldset>
    ${withCats ? `<fieldset><legend>Rayon</legend>${categories.map((c) => `<label><input type="checkbox" name="cat" value="${c.id}"> ${esc(c.name)}</label>`).join("")}</fieldset>` : ""}
  </form>
</aside>`;
const toolbar = `<div class="toolbar"><span class="count"></span><label>Trier par <select class="sort">
  <option value="score">Les mieux notés</option><option value="prix-asc">Prix croissant</option><option value="prix-desc">Prix décroissant</option><option value="nom">Nom (A à Z)</option>
</select></label></div>`;

// Rayons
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
<div class="rayon-head"><span>${c.emoji}</span><div><h1>${esc(c.name)}</h1><p class="lead">${esc(c.description)}</p></div></div>
<div class="listing">
  ${filters(false)}
  <div class="listing-main">
    ${toolbar}
    <div class="grid">${list.map((p) => productCard(p, "../")).join("")}${partners.filter((q) => q.category === c.id).map(partnerCard).join("")}</div>
    <p class="empty" hidden>Aucun produit ne correspond à ces filtres.</p>
    <p class="small">${priceNote}</p>
  </div>
</div>`,
    })
  );
}

// Recherche (tout se fait dans le navigateur, sans serveur)
write(
  "recherche.html",
  layout({
    title: `Recherche · ${config.siteName}`,
    description: "Rechercher un produit ou un ustensile de cuisine.",
    page: "recherche.html",
    head: `<meta name="robots" content="noindex">`,
    body: `
<p class="crumbs"><a href="index.html">Accueil</a> › Recherche</p>
<h1 class="search-title">Tous nos produits</h1>
<div class="listing" data-search>
  ${filters(true)}
  <div class="listing-main">
    ${toolbar}
    <div class="grid">${byScore.map((p) => productCard(p, "./")).join("")}${partners.map(partnerCard).join("")}</div>
    <p class="empty" hidden>Aucun produit ne correspond à votre recherche. Essayez un autre mot, par exemple « café » ou « rangement ».</p>
    <p class="small">${priceNote}</p>
  </div>
</div>`,
  })
);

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
  <div class="product-thumb">${picture(p, true)}</div>
  <div>
    <h1>${esc(p.name)}</h1>
    <p class="lead">${esc(p.short)}</p>
    ${badges(p)}<div class="product-price"><div class="card-price">${priceBlock(p, true)}</div><span class="score">Note de la rédaction : ${p.score.toFixed(1).replace(".", ",")}/10</span></div>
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
  <div class="rank-thumb">${picture(p)}</div>
  <div class="rank-body">
    <p class="badge">${esc(item.badge)}</p>
    <h2><a href="../produits/${p.id}.html">${esc(p.name)}</a></h2>
    <p>${esc(item.why)}</p>
    <div class="card-price">${priceBlock(p)}</div>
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
<p>Les photos marquées « Photo d'illustration » proviennent d'Unsplash (licence Unsplash, usage commercial autorisé). Elles illustrent l'usage du produit et ne représentent pas forcément le modèle exact vendu.</p>${partners.length ? `<p>Certains liens mènent vers des marques partenaires par l'intermédiaire de la plateforme d'affiliation Awin : nous percevons alors une commission sur les achats effectués. Les photos et les prix de ces produits proviennent des catalogues fournis par les marques et sont mis à jour chaque jour ; seul le prix affiché sur le site de la marque au moment de l'achat fait foi.</p>` : ""}
<h2>Prix et disponibilité</h2>
<p>Lorsqu'un prix est affiché, il provient d'Amazon.fr à la date et à l'heure indiquées, en euros TTC, et peut changer à tout moment. À défaut, seule une gamme de budget indicative est donnée. Seuls le prix et la disponibilité affichés sur le site du vendeur au moment de l'achat font foi. La vente, la livraison, les retours et la garantie relèvent exclusivement du vendeur.</p>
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
