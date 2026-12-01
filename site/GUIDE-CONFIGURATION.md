# Guide : connecter YouTube et Facebook

À faire **une seule fois**. Ensuite, la publication est automatique.

> 🔒 **Sécurité** : les fichiers du dossier `secrets/` donnent accès à votre chaîne et à votre Page. Ne les envoyez à personne, ne les collez dans aucune conversation (même avec Claude). Placez-les simplement dans le dossier.

Toutes les commandes se lancent dans un terminal ouvert dans le dossier `site`.

---

## Partie 1 : YouTube

### 1. Créer la chaîne
Connectez-vous à YouTube avec le compte Google de votre choix et créez une chaîne « Cuisine Astucieuse ».

### 2. Créer le projet Google Cloud
1. Allez sur **console.cloud.google.com** avec le même compte Google.
2. En haut, cliquez sur le sélecteur de projet → **Nouveau projet** → nom : `Cuisine Astucieuse` → **Créer**.

### 3. Activer l'API YouTube
1. Menu → **API et services** → **Bibliothèque**.
2. Cherchez **YouTube Data API v3** → **Activer**.

### 4. Configurer l'écran d'autorisation
1. Menu → **API et services** → **Écran de consentement OAuth** (ou « Google Auth Platform »).
2. Type d'utilisateur : **Externe**. Nom de l'application : `Cuisine Astucieuse`. Adresse e-mail d'assistance : la vôtre.
3. Dans **Accès aux données / Champs d'application**, ajoutez : `https://www.googleapis.com/auth/youtube.upload`.
4. Dans **Audience**, ajoutez votre propre adresse Gmail comme **utilisateur test**.
5. Puis cliquez sur **Publier l'application** (passer en production).
   ⚠️ Important : sans cette étape, la connexion expire au bout de 7 jours et la publication s'arrête.

### 5. Créer l'identifiant
1. Menu → **API et services** → **Identifiants** → **Créer des identifiants** → **ID client OAuth**.
2. Type d'application : **Application de bureau**. Nom : `Robot`.
3. Cliquez sur **Télécharger le JSON**.
4. Renommez ce fichier en `youtube-client.json` et placez-le dans le dossier `site/secrets/`.

### 6. Connecter la chaîne
```
npm run connecter-youtube
```
Le navigateur s'ouvre. Choisissez votre compte et votre chaîne.
Google affichera « Google n'a pas validé cette application » : c'est normal, car c'est votre propre application. Cliquez sur **Paramètres avancés** → **Accéder à Cuisine Astucieuse** → **Autoriser**.

### 7. Activer la publication
Dans `config.json`, mettez `"youtube": { "enabled": true, "privacy": "public" }`.

### ⚠️ À savoir : la validation de Google
Les vidéos envoyées par une application que Google n'a pas encore contrôlée **restent en privé**. Pour qu'elles soient publiques, il faut faire une demande d'audit (gratuite) : cherchez **« YouTube API Services Audit and Quota Extension Form »** et remplissez-la en expliquant que vous publiez vos propres vidéos sur votre propre chaîne. Le délai est en général de quelques jours à quelques semaines.

---

## Partie 2 : Page Facebook

### 1. Créer la Page
Sur Facebook : **Pages** → **Créer une Page** → nom `Cuisine Astucieuse`, catégorie « Site web de cuisine » ou proche.

### 2. Créer l'application Meta
1. Allez sur **developers.facebook.com** → **Mes apps** → **Créer une app**.
2. Choisissez le cas d'usage qui permet de **gérer une Page** (publier du contenu sur une Page). Nom : `Cuisine Astucieuse Robot`.
3. Dans **Paramètres de l'app** → **Général**, notez l'**ID de l'app** et la **Clé secrète** (cliquez sur « Afficher »).

L'application peut rester en **mode développement** : en tant qu'administrateur, vous pouvez publier sur votre propre Page.

### 3. Obtenir un jeton
1. Allez dans **Outils** → **Explorateur de l'API Graph**.
2. À droite, choisissez votre application.
3. Ajoutez les autorisations : `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `pages_manage_engagement`.
4. Cliquez sur **Generate Access Token**, puis autorisez votre Page.
5. Copiez le jeton affiché.

### 4. Créer le fichier de configuration
Dans `site/secrets/`, créez un fichier `facebook-setup.json` avec ce contenu (en remplaçant les valeurs) :
```json
{
  "appId": "ID DE L'APP",
  "appSecret": "CLÉ SECRÈTE",
  "userToken": "JETON COPIÉ",
  "pageName": "Cuisine Astucieuse"
}
```

### 5. Connecter la Page
```
npm run connecter-facebook
```
Le script transforme le jeton temporaire en jeton de Page **durable** et l'enregistre dans `secrets/facebook.json`. Vous pouvez ensuite supprimer `facebook-setup.json`.

### 6. Activer la publication
Dans `config.json`, mettez `"facebook": { "enabled": true }`.

---

## Partie 3 : vérifier

```
npm run daily -- --simulation
```
Fait tout, sauf l'envoi : idéal pour vérifier.

```
npm run daily
```
La vraie routine : site → vidéo du jour → publication. Le compte rendu est dans `logs/`.

---

## Partie 4 : recevoir le rapport sur Telegram (facultatif, recommandé)

Chaque jour après la routine, vous recevez un message : vidéo fabriquée, liens des publications, et problèmes éventuels.

1. Dans Telegram, ouvrez une discussion avec **@BotFather** (le compte officiel, avec le badge bleu).
2. Envoyez `/newbot`, choisissez un nom (par exemple `Cuisine Astucieuse Rapport`) puis un identifiant se terminant par `bot`.
3. BotFather vous donne un **jeton** (une longue suite de chiffres et de lettres).
4. Dans `site/secrets/`, créez `telegram.json` :
   ```json
   { "botToken": "LE JETON DONNÉ PAR BOTFATHER" }
   ```
5. Dans Telegram, ouvrez votre nouveau bot et envoyez-lui « bonjour ».
6. Lancez :
   ```
   npm run connecter-telegram
   ```
   Vous recevez un message de test : c'est prêt.

Sans Telegram, le rapport reste disponible dans le fichier `rapport.html` (double-cliquez dessus pour l'ouvrir).

---

## Partie 5 : le lancement automatique

Le lancement automatique se fait **en ligne, sur GitHub** : voir **GUIDE-EN-LIGNE.md** à la racine du projet. Les valeurs obtenues dans les parties 1, 2 et 4 sont à ranger dans le coffre-fort GitHub (étape 5 de ce guide).
