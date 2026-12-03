# Guide : tout faire tourner en ligne avec GitHub

Une fois ce guide suivi, **tout se passe sur les serveurs de GitHub** : chaque jour à 17h30 (heure d'Abidjan), le robot met le site à jour, fabrique la vidéo, la publie, vous envoie le rapport sur Telegram et met le site en ligne. **Votre PC peut rester éteint.** Tout est gratuit.

---

## Étape 1 : créer le compte GitHub
1. Allez sur **github.com** → **Sign up**.
2. Choisissez un nom d'utilisateur (il apparaîtra dans l'adresse du site, par exemple `cuisine-astucieuse.github.io`).

## Étape 2 : créer le dépôt (le « dossier en ligne »)
1. En haut à droite : **+** → **New repository**.
2. Nom : `cuisine-astucieuse`.
3. Visibilité : **Public**. C'est nécessaire pour que GitHub héberge le site gratuitement. Le code sera visible, mais **aucun accès secret n'y figure** : ils sont rangés à part, dans le coffre-fort (étape 5).
4. Ne cochez rien d'autre (pas de README) → **Create repository**.
5. Donnez l'adresse du dépôt à Claude, par exemple `https://github.com/VOTRE-NOM/cuisine-astucieuse`.

## Étape 3 : envoyer le projet en ligne
Claude envoie le projet sur GitHub. Une fenêtre GitHub s'ouvrira pour vous demander de vous connecter : **connectez-vous vous-même** et autorisez.

## Étape 4 : activer l'hébergement du site
Dans le dépôt : **Settings** → **Pages** → **Source** : choisissez **GitHub Actions**.

## Étape 5 : ranger les accès dans le coffre-fort
Dans le dépôt : **Settings** → **Secrets and variables** → **Actions** → **New repository secret**.
Créez un secret pour chaque ligne (le nom exact à gauche, la valeur à droite) :

| Nom du secret | Valeur |
|---|---|
| `YOUTUBE_CLIENT_ID` | Le `client_id` du fichier Google `youtube-client.json` |
| `YOUTUBE_CLIENT_SECRET` | Le `client_secret` du même fichier |
| `YOUTUBE_REFRESH_TOKEN` | Le jeton obtenu à la connexion de la chaîne |
| `FACEBOOK_PAGE_ID` | L'identifiant de votre Page |
| `FACEBOOK_PAGE_TOKEN` | Le jeton de Page durable |
| `TELEGRAM_BOT_TOKEN` | Le jeton donné par BotFather |
| `TELEGRAM_CHAT_ID` | L'identifiant de votre discussion avec le bot |
| `AMAZON_CLIENT_ID` | Identifiant de la Creators API (Amazon Partenaires) |
| `AMAZON_CLIENT_SECRET` | Secret de la Creators API |
| `AWIN_FEEDS` | Les adresses de téléchargement des flux produits Awin, une par ligne |

Ces valeurs s'obtiennent en suivant **site/GUIDE-CONFIGURATION.md**. C'est la **seule fois** où le PC sert : il faut une connexion initiale pour récupérer les jetons. Ensuite, tout tourne en ligne.

> 🔒 Ne collez jamais ces valeurs ailleurs que dans le coffre-fort GitHub : ni dans le code, ni dans une conversation.

Vous pouvez faire l'étape 5 plus tard : sans accès, la routine fabrique quand même les vidéos et met le site à jour.

### Marques partenaires avec vraies photos (Awin)
Awin est une plateforme d'affiliation où les marques (par exemple KitchenAid, Kenwood, Braun) fournissent leur catalogue complet : photos, prix et liens. La routine le lit chaque jour et ajoute ces produits au site, dans les bons rayons.
1. Inscription éditeur sur **awin.com** (choisissez la région France). Awin demande 1 € remboursé sur le premier paiement, pour vérifier le compte. Les paiements hors Europe passent par **Payoneer**.
2. Indiquez l'adresse du site : `https://kakashitsuya-code.github.io/cuisine-astucieuse`, thème « Maison et cuisine ».
3. Une fois accepté : **Annonceurs** → cherchez « cuisine », « électroménager », « ustensiles » → **Rejoindre le programme** pour chaque marque. Chaque marque accepte ou refuse.
4. Pour chaque marque acceptée : **Boîte à outils** → **Create-a-Feed** (flux de produits) → choisissez la marque, langue français, format **CSV**, compression **gzip** → copiez l'adresse de téléchargement.
5. Rangez toutes les adresses (une par ligne) dans le secret `AWIN_FEEDS`. C'est fini : dès la routine suivante, les produits apparaissent sur le site.

> 🔒 Ces adresses contiennent votre clé Awin : rangez-les uniquement dans le coffre-fort GitHub.

Réglages possibles dans `site/config.json`, rubrique `"awin"` : `maxPerMerchant` (40 produits par marque par défaut), `maxPrice` (600 € par défaut), `exclude` (mots à écarter, par exemple `["pièce détachée"]`).

### Vraies photos et vrais prix Amazon (plus tard)
Amazon interdit de copier ses photos et ses prix à la main ou par un robot de lecture. Il faut passer par son API officielle, la **Creators API**, qui remplace l'ancienne PA-API 5 fermée en mai 2026.
- Elle s'ouvre seulement une fois que votre compte Amazon Partenaires a réalisé des **ventes** (au moins 3 ventes dans les 180 jours pour être validé). Amazon coupe l'accès après 30 jours sans vente.
- Quand elle est disponible : Amazon Partenaires → **Outils** → **Creators API** → créer des identifiants, puis rangez-les dans les deux secrets `AMAZON_CLIENT_ID` et `AMAZON_CLIENT_SECRET`.
- La routine récupère alors chaque jour la photo et le prix de chaque produit. Le prix est affiché avec sa date et son heure, et disparaît s'il a plus de 24 h (règle d'Amazon).
- En attendant, le site et les vidéos affichent une **gamme de budget** (ex. « 15 à 30 € ») et renvoient vers Amazon.fr pour le prix exact.

## Étape 6 : premier lancement (test)
1. Dans le dépôt : onglet **Actions** → si GitHub le demande, cliquez sur **I understand my workflows, go ahead and enable them**.
2. À gauche : **Routine quotidienne** → **Run workflow** → cochez **Simulation** → **Run workflow**.
3. Au bout de 3 à 5 minutes, une coche verte ✅ apparaît. Cliquez dessus pour voir le journal et télécharger la vidéo du jour (rubrique **Artifacts**).
4. Votre site est en ligne à l'adresse affichée (par exemple `https://VOTRE-NOM.github.io/cuisine-astucieuse/`).

## Étape 7 : activer la publication
Sur GitHub, ouvrez `site/config.json` → icône ✏️ (modifier) :
- `"siteUrl"` : l'adresse de votre site ;
- `"youtube": { "enabled": true, ... }` et/ou `"facebook": { "enabled": true }`.

Puis **Commit changes**. C'est fini : la routine tourne seule chaque jour.

---

## Au quotidien
- **Rapport** : sur Telegram après chaque routine. Le détail est dans l'onglet **Actions** du dépôt.
- **Vidéo du jour** : téléchargeable pendant 14 jours dans l'onglet **Actions** (Artifacts).
- **Lancer à la main** : Actions → Routine quotidienne → Run workflow.
- **Mettre en pause** : Actions → Routine quotidienne → menu **…** → **Disable workflow**.
- **Changer l'heure** : modifier la ligne `cron` dans `.github/workflows/routine.yml` (l'heure est en temps universel, identique à l'heure d'Abidjan).

À savoir : aux heures chargées, GitHub peut lancer la routine avec quelques minutes de retard. C'est normal.
