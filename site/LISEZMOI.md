# Cuisine Astucieuse : site d'affiliation (phase 1)

## Comment ça marche

Le site est généré à partir de fichiers de données. Le futur robot n'aura qu'à mettre ces fichiers à jour, puis à relancer la génération.

| Fichier | Contenu |
|---|---|
| `config.json` | Nom du site, identifiant partenaire Amazon (`affiliateTag`), mode démonstration |
| `data/products.json` | Les produits |
| `data/categories.json` | Les catégories |
| `data/guides.json` | Les guides « Top 5 » |
| `build.js` | Le générateur, qui crée le site dans `dist/` |
| `style.css` | Le design |

## Générer le site

```
node build.js
```

Le site complet apparaît dans le dossier `dist/`, prêt à être mis en ligne (Vercel, Netlify, Cloudflare Pages).

## Avant la mise en ligne

1. Remplacer `VOTRE-TAG-21` dans `config.json` par votre identifiant Amazon Partenaires.
2. Passer `"demo": false` une fois les vrais produits en place.
3. Compléter `ownerName`, `contactEmail`, `siteUrl` et le bloc `host` (nom, adresse et contact de l'hébergeur), obligatoires dans les mentions légales en France.

## Usine à vidéos (phase 2)

```
npm run video                                   # vidéo du jour (rotation automatique)
node video/make-video.js --product <id>         # vidéo d'un produit précis
node video/make-video.js --guide <id>           # vidéo « Top 5 » d'un guide
```

Chaque vidéo produit dans `video/out/` :
- `<id>.mp4` : vidéo verticale 1080x1920 avec voix off et sous-titres, prête pour les Shorts et les Reels ;
- `<id>.json` : titre, description avec liens affiliés et mention d'affiliation, hashtags (utilisé par la publication en phase 3).

Rotation quotidienne : un produit par jour, du mieux noté au moins bien noté, et une vidéo « Top 5 » tous les 4 jours. L'avancement est gardé dans `video/state.json`.

Musique : déposez des fichiers `.mp3` libres de droits dans `video/music/` (par exemple depuis la bibliothèque audio de YouTube). Ils sont ajoutés automatiquement en fond, à faible volume.

Voix : voix française de Windows (gratuite). Elle pourra être remplacée par une voix plus naturelle (service payant) en modifiant `video/tts.js`.

## Publication automatique (phase 3)

```
npm run daily                    # routine complète : site → vidéo du jour → publication
npm run daily -- --simulation    # même chose, sans rien envoyer
npm run publish                  # publier seulement les vidéos en attente
```

- **YouTube** : publication en Shorts (`publish/youtube.js`).
- **Facebook** : publication en Reels sur votre Page, avec les liens en commentaire (`publish/facebook.js`), car les liens ne sont pas cliquables dans la légende d'un Reel.
- Chaque plateforme s'active dans `config.json` → `publish`. `perRun` = nombre de vidéos publiées par exécution.
- L'historique des publications est gardé dans `publish/published.json` : une vidéo n'est jamais publiée deux fois.
- Les accès (jetons) sont dans `secrets/`, à ne jamais partager.
- Le compte rendu de chaque exécution est dans `logs/`.

Pour connecter les comptes, suivez **GUIDE-CONFIGURATION.md**.

## Automatisation en ligne (phase 4)

- La routine tourne **en ligne sur GitHub** chaque jour à 17h30 (heure d'Abidjan) : `.github/workflows/routine.yml` à la racine du projet. Le PC peut rester éteint.
- En ligne, la voix est **Piper** (voix française neuronale gratuite) ; sur un PC Windows, la voix Windows sert de secours.
- Les accès sont lus dans le coffre-fort GitHub (variables d'environnement), ou à défaut dans `secrets/`.
- Le site est hébergé gratuitement par **GitHub Pages**.
- Rapport : message Telegram (si connecté) + journal dans l'onglet Actions. Résumé des exécutions : `logs/runs.json`.
- Mise en place : voir **GUIDE-EN-LIGNE.md** à la racine du projet.
- `tache/` : ancienne tâche Windows (retirée), gardée pour un usage sur PC si besoin.
