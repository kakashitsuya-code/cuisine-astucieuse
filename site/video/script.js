// Écrit le script d'une vidéo (scènes + texte de la voix off + texte de publication).
// Version à modèles : fonctionne sans clé d'API. Plus tard, l'IA pourra écrire des scripts plus variés
// en renvoyant exactement la même structure.

const pick = (arr, seed) => arr[Math.abs(hash(seed)) % arr.length];
function hash(s) {
  let h = 0;
  for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0;
  return h;
}

// Une vidéo reste en ligne des mois : on n'y donne jamais de prix précis (Amazon impose
// un prix daté de moins de 24 h), seulement une gamme de budget.
function budgetScreen(n) {
  if (n < 15) return "Moins de 15 €";
  if (n < 30) return "15 à 30 €";
  if (n < 60) return "30 à 60 €";
  if (n < 100) return "60 à 100 €";
  return "Plus de 100 €";
}
function budgetVoice(n) {
  if (n < 15) return "moins de 15 euros";
  if (n < 30) return "entre 15 et 30 euros";
  if (n < 60) return "entre 30 et 60 euros";
  if (n < 100) return "entre 60 et 100 euros";
  return "plus de 100 euros";
}

// Adresse du site lisible à l'écran (sans https://).
const domain = (config) => config.siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");

// Photo de la scène : photo d'ambiance libre de droits (une vidéo reste en ligne trop longtemps
// pour y mettre une photo Amazon, qui doit avoir moins de 24 h).
function photoUrl(p) {
  return p.photo ? p.photo + "?auto=format&fit=crop&w=900&h=700&q=80" : null;
}

function lower1(s) {
  return s.charAt(0).toLowerCase() + s.slice(1);
}

// ---------- Vidéo « un produit » ----------
function productScript(p, config) {
  const hooks = [
    `Ce petit gadget va changer ta cuisine.`,
    `Tu ne connais pas encore ce gadget ? Tu vas l'adorer.`,
    `Le gadget de cuisine que tout le monde s'arrache en ce moment.`,
    `Arrête de galérer en cuisine, regarde plutôt ça.`,
  ];
  const ordinals = ["Premier atout", "Deuxième atout", "Et en plus"];

  const scenes = [
    { kind: "hook", emoji: p.emoji, image: photoUrl(p), title: pick(hooks, p.id), voice: pick(hooks, p.id) },
    { kind: "product", emoji: p.emoji, image: photoUrl(p), title: p.name, subtitle: p.short, voice: `${p.name}. ${p.short}` },
    ...p.pros.slice(0, 3).map((pro, i) => ({
      kind: "benefit",
      emoji: "✅",
      title: pro,
      index: i + 1,
      voice: `${ordinals[i]} : ${lower1(pro)}.`,
    })),
    {
      kind: "honest",
      emoji: "⚠️",
      title: "Petit bémol",
      subtitle: p.cons[0],
      voice: `Seul petit bémol : ${lower1(p.cons[0])}.`,
    },
    {
      kind: "price",
      emoji: "🏷️",
      title: `Budget : ${budgetScreen(p.price)}`,
      subtitle: `Note de la rédaction : ${p.score.toFixed(1).replace(".", ",")}/10`,
      voice: `Côté budget, comptez ${budgetVoice(p.price)}, prix exact sur Amazon. Notre note : ${String(p.score.toFixed(1)).replace(".", " virgule ")} sur 10.`,
    },
    {
      kind: "cta",
      emoji: "👇",
      title: "Le lien est sur notre site",
      subtitle: domain(config),
      voice: `Le lien est sur notre site, ${config.siteName}. Abonne-toi pour une astuce par jour !`,
    },
  ];

  return {
    id: `produit-${p.id}`,
    scenes,
    post: {
      title: `${p.name} : ça vaut le coup ? #shorts`,
      body: `${p.short}\n\n👉 Voir le prix du jour sur Amazon : {{AFFILIATE:${p.id}}}\n📖 Tous nos guides : {{SITE}}`,
      hashtags: ["cuisine", "astucecuisine", "gadgetcuisine", "ustensiles"],
    },
  };
}

// ---------- Vidéo « Top 5 » à partir d'un guide ----------
function guideScript(g, byId, config) {
  const items = [...g.items].reverse(); // on garde le n°1 pour la fin
  const scenes = [
    { kind: "hook", emoji: g.emoji, title: g.title, voice: `${g.title.replace(/^Top 5/, "Voici le top 5")}. Reste jusqu'au numéro un !` },
    ...items.map((item, i) => {
      const p = byId[item.product];
      const rank = items.length - i;
      return {
        kind: "rank",
        emoji: p.emoji,
        image: photoUrl(p),
        rank,
        title: p.name,
        subtitle: `${item.badge} · ${budgetScreen(p.price)}`,
        voice: `Numéro ${rank} : ${p.name}. ${item.why.split(". ")[0].replace(/\.$/, "")}.`,
      };
    }),
    {
      kind: "cta",
      emoji: "👇",
      title: "Le guide complet est sur notre site",
      subtitle: domain(config),
      voice: `Tous les liens et le guide complet sont sur notre site, ${config.siteName}. Abonne-toi pour ne rien rater !`,
    },
  ];

  return {
    id: `guide-${g.id}`,
    scenes,
    post: {
      title: `${g.title} #shorts`,
      body: `${g.short}\n\n${g.items
        .map((it, i) => `${i + 1}. ${byId[it.product].name} : {{AFFILIATE:${it.product}}}`)
        .join("\n")}\n\n📖 Le guide complet : {{SITE}}/guides/${g.id}.html`,
      hashtags: ["cuisine", "top5", "astucecuisine", "gadgetcuisine"],
    },
  };
}

module.exports = { productScript, guideScript, budgetScreen };
