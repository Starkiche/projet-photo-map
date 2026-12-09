# Déploiement — Photo Map

## Vue d'ensemble

L'application est découpée en trois parties indépendantes, chacune hébergée sur un service différent :

```
Navigateur
    │
    ├──► Cloudflare Pages      (le site web, les pages que tu vois)
    │         │
    │         └──► Render              (le serveur, la logique)
    │                   │
    │                   ├──► Neon              (la base de données)
    │                   └──► Cloudflare R2     (toutes les photos)
    │
    └──► GitHub                (le code source)
```

---

## Les services

### Cloudflare Pages — le site web
**URL :** `https://projet-photo-map.pages.dev`
**Dashboard :** [dash.cloudflare.com](https://dash.cloudflare.com) → Workers & Pages

C'est ce que l'utilisateur voit : les pages Vue.js compilées en fichiers statiques (HTML, CSS, JS). Cloudflare les distribue depuis des serveurs partout dans le monde pour un chargement rapide.

Quand tu pousses du code sur la branche `main` de GitHub, Cloudflare reconstruit et redéploie automatiquement le site.

**Plan gratuit :** illimité pour un usage normal.

---

### Render — le serveur (backend)
**URL :** `https://photo-map-api.onrender.com`
**Dashboard :** [dashboard.render.com](https://dashboard.render.com)

C'est le cerveau de l'application : il reçoit les requêtes du site, interroge la base de données, gère les uploads de photos, vérifie l'authentification, etc.

Il tourne en permanence sur un serveur Linux. Sur le plan gratuit, il se met en veille après 15 minutes sans activité — la première requête après une période d'inactivité prend ~30 secondes (cold start).

**Plan gratuit :** suffisant pour un usage personnel. Plan payant ($7/mois) si tu veux éviter les cold starts.

**Rappel quotidien du défi (10h) :** envoyé par le serveur lui-même (vérification toutes les 5 minutes), ce qui suppose qu'il ne dorme pas : c'est le cas grâce au ping UptimeRobot sur `/health` toutes les 10 minutes. Si ce ping est un jour arrêté, le rappel ne partira plus de façon fiable.

---

### Neon — la base de données PostgreSQL
**Dashboard :** [console.neon.tech](https://console.neon.tech)

Stocke toutes les données structurées : liste des voyages, métadonnées des photos, adresses, lieux, pays, visites analytics, notes admin.

Les photos elles-mêmes ne sont PAS stockées ici (trop lourd) — seulement leurs URLs et métadonnées.

**Plan gratuit :** 512 MB de stockage. Visible dans la page Profil de l'app.

---

### Cloudflare R2 — toutes les photos
**Dashboard :** [dash.cloudflare.com](https://dash.cloudflare.com) → R2 Object Storage

Stocke les fichiers image WebP (voyages, adresses et lieux) et les **fichiers d'origine** des photos d'albums (dossier `originals/` de chaque album, téléchargés directement par le navigateur via des liens signés). C'est l'équivalent d'Amazon S3, mais sans frais de sortie de données.

**Plan gratuit :** 10 GB de stockage, 1M opérations d'écriture/mois, 10M lectures/mois. Visible dans la page Profil. Au-delà : environ 0,015 $/Go/mois.

**Règle CORS obligatoire** (bucket › Settings › CORS Policy). `GET` / `HEAD` : le ZIP d'un album est construit par le navigateur. `PUT` : les photos d'albums sont envoyées directement par le navigateur sur R2 (liens d'envoi signés, cf. `composables/voyages/albumPhotoUpload.ts`) ; sans `PUT`, l'envoi repasse automatiquement par le serveur, plus lent.
```json
[
  {
    "AllowedOrigins": ["https://www.photomap.fr", "https://photomap.fr", "https://projet-photo-map.pages.dev", "http://localhost:2000"],
    "AllowedMethods": ["GET", "HEAD", "PUT"],
    "AllowedHeaders": ["*"],
    "MaxAgeSeconds": 3600
  }
]
```

---

### Cloudflare Web Analytics — les stats de visites
**Dashboard :** [dash.cloudflare.com](https://dash.cloudflare.com) → Web Analytics

Trackе les visites de l'application : nombre de pages vues, pays des visiteurs, appareils (mobile/desktop), pages les plus visitées. Fonctionne pour tous les visiteurs, connectés ou non.

Le beacon JS est déjà intégré dans `index.html`. Les données sont visibles dans la page Profil de l'app (section Statistiques → Visites Cloudflare).

**Note :** les données n'apparaissent qu'après quelques heures de collecte. Si la carte affiche un message d'erreur, vérifier que `CF_WEB_ANALYTICS_TAG` est bien renseigné sur Render.

**Plan gratuit :** jusqu'à 500 000 visites/mois.

---

### GitHub — le code source
**Repo :** `github.com/Starkiche/projet-photo-map`

Contient tout le code de l'application.

> Le repo `photo-map-assets` (ancien stockage public des photos d'adresses/lieux via jsDelivr) n'est plus utilisé depuis la migration vers R2 — voir `docs/spec/technique.md`. Ses fichiers n'ont pas encore été supprimés (nettoyage manuel à faire séparément).

---

## Variables d'environnement

### Sur Render (backend)
Ces variables sont à configurer dans Dashboard → ton service → Environment :

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | URL de connexion Neon (PostgreSQL) |
| `JWT_SECRET` | Clé secrète pour signer les tokens de connexion |
| `JWT_EXPIRATION` | Durée de validité du token (ex: `7d`) |
| `NODE_ENV` | `production` |
| `ADMIN_USERNAME` | Identifiant du compte admin |
| `ADMIN_PASSWORD` | Mot de passe du compte admin |
| `R2_ACCOUNT_ID` | ID de ton compte Cloudflare |
| `R2_ACCESS_KEY_ID` | Clé d'accès R2 |
| `R2_SECRET_ACCESS_KEY` | Clé secrète R2 |
| `R2_BUCKET_NAME` | Nom du bucket R2 |
| `R2_PUBLIC_URL` | URL publique du bucket R2 |
| `CF_API_TOKEN` | Token API Cloudflare (stats R2 et visites : permission « Account Analytics : Read » ; builds du site : « Cloudflare Pages : Read ») |
| `CF_WEB_ANALYTICS_TAG` | Token du site Cloudflare Web Analytics (pour les stats de visites) |
| `CF_PAGES_PROJECT` | Nom du projet Cloudflare Pages (Workers & Pages), pour le compteur de builds du mois dans l'admin |
| `VAPID_PUBLIC_KEY` | Notifications sur le téléphone : clé publique (générée une fois avec `npx web-push generate-vapid-keys`). Sans elle, l'option n'est pas proposée |
| `VAPID_PRIVATE_KEY` | Clé privée correspondante (secrète). Changer ces clés désabonne tous les appareils |

### Sur Cloudflare Pages (frontend)
À configurer dans le dashboard Pages → Settings → Environment variables :

| Variable | Valeur |
|----------|--------|
| `VITE_API_URL` | `https://photo-map-api.onrender.com/api` |

---

## En cas de problème

### Le site ne charge pas
→ Vérifier le dashboard Cloudflare Pages : le dernier déploiement a-t-il réussi ?

### Le site charge mais les données n'arrivent pas (erreurs réseau)
→ Vérifier que le backend Render est actif (dashboard Render → Logs)
→ Possible cold start : attendre 30-60 secondes et réessayer

### Les photos ne s'affichent pas
→ Vérifier l'état du bucket R2 dans le dashboard Cloudflare

### Déployer manuellement
Render et Cloudflare Pages se redéploient automatiquement à chaque push sur `main`. Pour forcer un redéploiement :
- **Render :** Dashboard → Manual Deploy → Deploy latest commit
- **Cloudflare Pages :** Dashboard → ton projet → Deployments → Retry deployment

### Modifier les identifiants admin
Sur Render : Dashboard → Environment → modifier `ADMIN_USERNAME` et/ou `ADMIN_PASSWORD` → Save → redéploiement automatique.

---

## Workflow de développement

```
1. Développer en local (npm run dev:full)
2. Committer sur la branche develop
3. Merger develop → main
4. Push sur main → déploiement automatique Cloudflare Pages + Render
```
