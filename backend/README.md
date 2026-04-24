# Backend — Photo Map

Serveur Express + Node.js + TypeScript. Base de données PostgreSQL via Neon.

## Démarrage

```bash
npm install
npm run dev        # Démarre avec tsx (port 3001)
```

## Build production

```bash
npm run build      # Compile TypeScript → dist/
npm start          # Lance dist/server.js
```

## Variables d'environnement requises

Voir `backend/.env.example` pour la liste complète. Les essentielles :

- `DATABASE_URL` — URL de connexion Neon PostgreSQL
- `ADMIN_USERNAME` / `ADMIN_PASSWORD` — Compte admin
- `JWT_SECRET` — Clé de signature des tokens
- `R2_*` — Credentials Cloudflare R2 pour le stockage photos

## Endpoints

### Public
```
POST /api/auth/login
GET  /api/voyages
GET  /api/voyages/by-folder/:folder
GET  /api/voyages/:id
GET  /api/photos/all
GET  /api/photos/:folder
GET  /api/addresses
GET  /api/addresses/:id
GET  /api/pays
GET  /api/pays/:nom
GET  /api/lieux
GET  /api/lieux/:nom
POST /api/analytics/visit
GET  /health
```

### Protégés (JWT requis)
```
POST   /api/voyages/create
PUT    /api/voyages/:id
DELETE /api/voyages/:id
PUT    /api/voyages/:id/photos/add
PATCH  /api/voyages/:folder/photos/:id/meta
PATCH  /api/voyages/:folder/photos/:id/links
DELETE /api/voyages/:folder/photos/:id
POST   /api/addresses
PUT    /api/addresses/:id
DELETE /api/addresses/:id
POST   /api/pays
PUT    /api/pays/:id
DELETE /api/pays/:id
POST   /api/lieux
PUT    /api/lieux/:id
DELETE /api/lieux/:id
GET    /api/stats
GET    /api/admin/notes
PUT    /api/admin/notes
```

## Scripts utilitaires (one-shot, non inclus dans le build)

```bash
npm run migrate:postgres       # Migration SQLite → PostgreSQL (déjà effectuée)
npm run migrate:photos-r2      # Migration photos vers R2
```
