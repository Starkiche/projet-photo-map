# Guide de démarrage — Photo Map

## Prérequis

- Node.js 18+
- Un compte [Neon](https://neon.tech) avec une base de données PostgreSQL créée
- Les variables d'environnement configurées (voir ci-dessous)

---

## Installation

```bash
# Cloner le repo
git clone https://github.com/Starkiche/projet-photo-map.git
cd projet-photo-map

# Dépendances frontend
npm install

# Dépendances backend
cd backend && npm install && cd ..
```

---

## Configuration

### 1. Backend — `backend/.env`

Crée le fichier `backend/.env` à partir de `backend/.env.example` et remplis les valeurs :

```env
PORT=3001
NODE_ENV=development

ADMIN_USERNAME=ton_identifiant
ADMIN_PASSWORD=ton_mot_de_passe
JWT_SECRET=une_cle_secrete_longue_et_aleatoire
JWT_EXPIRATION=7d

DATABASE_URL=postgresql://...@...neon.tech/neondb?sslmode=require

R2_ACCOUNT_ID=...
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
R2_BUCKET_NAME=photomap-photos
R2_PUBLIC_URL=https://pub-xxx.r2.dev

GITHUB_OWNER=...
GITHUB_ASSETS_REPO=photo-map-assets
GITHUB_TOKEN=...

# Optionnel — active les stats R2 dans la page Profil
CF_API_TOKEN=...
```

### 2. Frontend — `.env`

À la racine du projet :

```env
VITE_API_URL=http://localhost:3001/api
```

---

## Démarrage

```bash
npm run dev:full
```

- **Frontend** : http://localhost:5173
- **Backend** : http://localhost:3001
- **Health check** : http://localhost:3001/health

---

## Authentification

Un seul compte admin, défini par les variables d'environnement `ADMIN_USERNAME` et `ADMIN_PASSWORD`. Pas de création de compte, pas de multi-utilisateurs.

La connexion se fait via le bouton en haut à droite de l'interface. Le token JWT est stocké dans le localStorage et valable `JWT_EXPIRATION` (7 jours par défaut).

---

## Page Profil & Statistiques

Accessible uniquement en étant connecté. Affiche :

- Compteurs de contenu (voyages, photos, adresses, destinations)
- Pays visités
- Utilisation Neon PostgreSQL (taille DB vs 512 MB gratuits)
- Utilisation Cloudflare R2 (stockage + opérations du mois) — nécessite `CF_API_TOKEN`
- Analytics de visites (pages vues, top pages)
- Notes & Todo personnelles (sauvegardées en base)

---

## Dépannage

**Le backend ne démarre pas**
→ Vérifier que `DATABASE_URL` est bien renseigné dans `backend/.env`
→ `cd backend && npm install`

**Erreur CORS**
→ Vérifier que le backend tourne sur le port 3001 et que `VITE_API_URL` pointe dessus

**Les photos ne s'affichent pas**
→ Vérifier les variables R2 dans `backend/.env`

---

## Déploiement

Voir `DEPLOIEMENT.md` pour l'architecture cloud complète (Render + Cloudflare Pages + Neon).
