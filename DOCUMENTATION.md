# Photo Map — Documentation

Application de cartographie de voyages et de photos, avec gestion de lieux, adresses, pays et galeries.

---

## Stack technique

### Frontend
| Techno | Usage |
|--------|-------|
| Vue 3 + TypeScript | Framework principal |
| Vite | Build tool + dev server |
| Vuetify 4 | Composants UI (Material Design) |
| Pinia | State management |
| Vue Router | Navigation (7 routes) |
| Vue I18n | Internationalisation |
| Leaflet | Cartes interactives avec markers GPS |
| Three.js / Cesium.js | Visualisation 3D |
| Chart.js | Statistiques |

### Backend
| Techno | Usage |
|--------|-------|
| Node.js + Express | Serveur API REST |
| TypeScript (tsx) | Compilation à la volée en dev |
| better-sqlite3 | Base de données SQLite locale |
| sharp | Redimensionnement et conversion WebP |
| multer | Upload de fichiers multipart |
| jsonwebtoken | Authentification JWT |
| exif-parser | Extraction métadonnées EXIF des photos |

### Services externes
| Service | Usage |
|---------|-------|
| Cloudflare R2 | Stockage de toutes les photos de voyages |
| GitHub + jsDelivr | CDN pour les photos d'adresses et de lieux |

---

## Structure du projet

```
projet-photo-map/
├── src/                        # Frontend Vue
│   ├── views/                  # Pages
│   │   ├── homePage/
│   │   ├── voyagesPage/        # Liste des voyages
│   │   ├── voyagePage/         # Détail voyage + galerie
│   │   ├── allPicturesPage/    # Galerie complète
│   │   ├── mainPicturesPage/   # Photos vedettes
│   │   ├── adressesPage/       # Adresses + carte
│   │   └── destinationsPage/   # Pays et lieux
│   ├── components/
│   │   ├── app/                # Composants métier (PhotoMap, AuthModal...)
│   │   └── ui-kit/             # Design system (BaseButton, BaseModal...)
│   ├── stores/                 # Pinia stores
│   ├── services/               # Appels API
│   ├── composables/            # Logique réutilisable Vue
│   ├── helpers/                # Utilitaires (format dates, coords...)
│   └── router/index.ts
│
├── backend/
│   ├── src/
│   │   ├── server.ts           # Point d'entrée Express
│   │   ├── db.ts               # Connexion SQLite + migrations schema
│   │   ├── routes/
│   │   │   ├── auth.ts         # POST /api/auth/login
│   │   │   ├── voyages.ts      # CRUD voyages + photos
│   │   │   ├── addresses.ts    # CRUD adresses + photos GitHub
│   │   │   ├── pays.ts         # CRUD pays
│   │   │   └── lieux.ts        # CRUD lieux + photos GitHub
│   │   ├── middleware/
│   │   │   └── auth.ts         # Vérification JWT (verifyToken)
│   │   └── migrate.ts          # Migration initiale JSON → SQLite (one-shot)
│   └── data/
│       └── photo-map.db        # Base SQLite
```

---

## Base de données (SQLite)

### Table `photos`
La table centrale. Chaque photo appartient à un voyage (`voyage_folder`).

| Colonne | Type | Description |
|---------|------|-------------|
| `id` | INTEGER PK | Auto-increment |
| `voyage_folder` | TEXT | Identifiant du voyage (ex: `2024-06-portugal`) |
| `photo_id` | INTEGER | Numéro dans le voyage |
| `title` | TEXT | Titre |
| `thumb` | TEXT | URL miniature |
| `url` | TEXT | URL R2 Cloudflare |
| `publicId` | TEXT | Clé R2 (ex: `photos/voyages/folder/uuid.webp`) |
| `latitude` / `longitude` | REAL | GPS EXIF |
| `date` / `time` | TEXT | Date de prise de vue |
| `cameraModel` | TEXT | Modèle d'appareil photo |
| `isMain` | INTEGER | Photo principale du voyage |
| `isDisplayedOnHomePage` | INTEGER | Affichée sur l'accueil |

### Table `voyages`
| Colonne | Description |
|---------|-------------|
| `folder` | Identifiant unique (ex: `2024-06-portugal`) |
| `type` | `voyage` par défaut |
| `locations` | JSON array de lieux |
| `participants` | JSON array |
| `day_adresses` | JSON des adresses par jour |
| `picture` | Photo de couverture |

### Tables `addresses`, `pays`, `lieux`
Entités géographiques avec coordonnées GPS, photos stockées sur GitHub/jsDelivr.

---

## Stockage des photos

### Voyages → Cloudflare R2
Les photos de voyages sont stockées sur R2 au format WebP.

- **Bucket** : `photomap-photos`
- **Chemin** : `photos/voyages/{voyage_folder}/{uuid}.webp`
- **URL publique** : `https://pub-046187f87d9e416a862204dbce93e356.r2.dev/photos/voyages/...`
- **Traitement** : Redimensionnement max 1400×1400px, qualité WebP 82%, rotation EXIF automatique

Les images décoratives (fonds de page) suivent le même schéma : `photos/background/*.webp`.

### Adresses et Lieux → GitHub + jsDelivr
Les photos d'adresses et de lieux sont poussées via l'API GitHub dans le repo `photo-map-assets` et servies via jsDelivr (CDN gratuit).

- **URL** : `https://cdn.jsdelivr.net/gh/Starkiche/photo-map-assets@main/{path}`

---

## API REST

### Auth
```
POST /api/auth/login       { username, password } → { token }
```

### Voyages
```
GET    /api/voyages                    Liste tous les voyages
GET    /api/voyages/:folder            Détail d'un voyage + photos
POST   /api/voyages/create             Crée un voyage
PUT    /api/voyages/:folder            Met à jour un voyage
DELETE /api/voyages/:folder            Supprime un voyage
POST   /api/voyages/:folder/photos     Upload photos (multer + R2)
DELETE /api/voyages/:folder/photos/:id Supprime une photo
```

### Adresses
```
GET    /api/addresses         Liste
POST   /api/addresses         Création + upload photos GitHub
PUT    /api/addresses/:id     Mise à jour
DELETE /api/addresses/:id     Suppression
```

### Pays & Lieux
```
GET/POST/PUT/DELETE /api/pays
GET/POST/PUT/DELETE /api/lieux
```

> Toutes les routes de modification nécessitent un header `Authorization: Bearer <token>`.

---

## Variables d'environnement

### Backend (`backend/.env`)
```env
PORT=3001
NODE_ENV=development

# Auth
ADMIN_USERNAME=...
ADMIN_PASSWORD=...
JWT_SECRET=...
JWT_EXPIRATION=7d

# Cloudflare R2
R2_ACCOUNT_ID=...
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
R2_BUCKET_NAME=photomap-photos
R2_PUBLIC_URL=https://pub-xxx.r2.dev

# GitHub CDN
GITHUB_OWNER=...
GITHUB_ASSETS_REPO=photo-map-assets
GITHUB_TOKEN=...
```

### Frontend (`.env`)
```env
VITE_API_URL=http://localhost:3001/api
```

---

## Lancer le projet

### Installation
```bash
npm install                  # Frontend
cd backend && npm install    # Backend
```

### Développement
```bash
npm run dev:full             # Frontend (port 2000) + Backend (port 3001) simultanément
npm run dev                  # Frontend seulement
npm run backend:dev          # Backend seulement
```

Le frontend proxifie `/api` vers le backend en dev. Il expose aussi `/photos/` et `/adressesPhotos/` depuis le disque local via un plugin Vite custom.

### Production
```bash
npm run build                # Build frontend
cd backend && npm run build  # Build backend (tsc)
cd backend && npm start      # Lance le serveur
```

---

## Flux : ajouter un voyage avec photos

1. L'admin se connecte → JWT stocké dans le store Pinia
2. Formulaire de création voyage → `voyageService.createVoyage()`
3. `POST /api/voyages/create` : multer capture les fichiers
4. Backend : extraction EXIF (GPS, date, appareil) → compression Sharp → upload R2
5. Insertion en DB : une ligne par photo dans `photos`, une dans `voyages`
6. Frontend recharge → Leaflet affiche les markers GPS, galerie affiche les WebP R2

---

## Notes importantes

- **Un seul compte admin** : credentials en variables d'env, pas de gestion multi-utilisateurs
- **SQLite** : pas de serveur DB, fichier local `backend/data/photo-map.db`
- **Composants globaux** : tous les `BaseXxx` (BaseButton, BaseModal...) sont auto-enregistrés dans `main.ts`
