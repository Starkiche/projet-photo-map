# Photo Map — Documentation technique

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
| Vue Router | Navigation |
| Vue I18n | Internationalisation |
| Leaflet | Cartes interactives avec markers GPS |
| leaflet.markercluster | Regroupement des marqueurs en clusters (carte des adresses) |
| xlsx (SheetJS 0.20.3, installé depuis cdn.sheetjs.com) | Lecture des relevés Excel BNP (page admin Finances), chargé à la demande |
| Three.js / Cesium.js | Visualisation 3D |
| Chart.js | Statistiques |

### Backend
| Techno | Usage |
|--------|-------|
| Node.js + Express | Serveur API REST |
| TypeScript | Compilé avec `tsc` en prod, `tsx` en dev |
| pg (node-postgres) | Connexion PostgreSQL |
| sharp | Redimensionnement et conversion WebP |
| multer | Upload de fichiers multipart (jusqu'à 100 MB) |
| jsonwebtoken | Authentification JWT |
| exif-parser | Extraction métadonnées EXIF des photos |

### Services externes
| Service | Usage |
|---------|-------|
| Neon | Base de données PostgreSQL hébergée |
| Cloudflare R2 | Stockage de toutes les photos (voyages, adresses, lieux) |
| Render | Hébergement du backend Node.js |
| Cloudflare Pages | Hébergement du frontend (fichiers statiques) |

---

## Structure du projet

```
projet-photo-map/
├── src/                        # Frontend Vue
│   ├── views/                  # Pages
│   │   ├── homePage/
│   │   ├── voyagesPage/        # Liste des voyages
│   │   ├── voyagePage/         # Détail voyage + galerie
│   │   ├── mainPicturesPage/   # Photos vedettes
│   │   ├── adressesPage/       # Adresses + carte
│   │   ├── destinationsPage/   # Pays et lieux
│   │   ├── profilPage/         # Profil admin + stats
│   │   └── catch/              # Pages 404 / 403
│   ├── components/
│   │   ├── app/                # Composants métier (PhotoMap, AuthModal...)
│   │   └── ui-kit/             # Design system (BaseButton, BaseModal...)
│   ├── stores/                 # Pinia stores
│   ├── services/               # Appels API
│   ├── composables/            # Logique réutilisable Vue
│   └── router/index.ts
│
├── backend/
│   ├── src/
│   │   ├── server.ts           # Point d'entrée Express + init table settings
│   │   ├── db.ts               # Pool de connexions PostgreSQL (Neon)
│   │   ├── schema.sql          # Définition des tables PostgreSQL
│   │   ├── routes/
│   │   │   ├── auth.ts         # POST /api/auth/login
│   │   │   ├── voyages.ts      # CRUD voyages + photos
│   │   │   ├── addresses.ts    # CRUD adresses + photos GitHub
│   │   │   ├── pays.ts         # CRUD pays
│   │   │   ├── lieux.ts        # CRUD lieux + photos GitHub
│   │   │   ├── stats.ts        # GET /api/stats
│   │   │   ├── analytics.ts    # POST /api/analytics/visit
│   │   │   └── settings.ts     # GET/PUT /api/admin/notes
│   │   └── middleware/
│   │       └── auth.ts         # Vérification JWT (verifyToken)
│   └── package.json
```

---

## Base de données (PostgreSQL — Neon)

### Table `photos`
| Colonne | Type | Description |
|---------|------|-------------|
| `id` | SERIAL PK | Auto-increment |
| `voyage_folder` | TEXT | Identifiant du voyage (ex: `2024-06-portugal`) |
| `photo_id` | INTEGER | Numéro dans le voyage |
| `title` | TEXT | Titre |
| `thumb` | TEXT | URL miniature R2 |
| `url` | TEXT | URL R2 |
| `full` | TEXT | URL pleine résolution R2 |
| `publicId` | TEXT | Clé R2 |
| `latitude` / `longitude` | DOUBLE PRECISION | GPS EXIF |
| `date` / `time` | TEXT | Date de prise de vue |
| `cameraModel` | TEXT | Modèle d'appareil photo |
| `isMain` | BOOLEAN | Photo principale du voyage |
| `isDisplayedOnHomePage` | BOOLEAN | Affichée sur l'accueil |
| `linked_address_id` | FK → addresses | Adresse liée |
| `source_key` / `source_size` / `source_mime` / `source_name` | TEXT / BIGINT / TEXT / TEXT | Fichier d'origine tel qu'envoyé (clé R2 `photos/voyages/<album>/originals/…`, octets, type, nom) ; NULL pour les photos envoyées avant la conservation des originaux |
| `edited_key` | TEXT | Version retouchée en pleine résolution (JPEG), téléchargée à la place de l'original |
| `grid_thumb_key` / `grid_thumb_src` | TEXT / TEXT | Miniature carrée 400 px des cases carrées (« Toutes mes photos », album sur téléphone, fil) (clé R2 `photos/voyages/<album>/grid-…`) et url dont elle est tirée (périmée si `url` change) — lib/gridThumbs.ts |
| `row_thumb_key` / `row_thumb_src` | TEXT / TEXT | Miniature 640 px de haut, proportions gardées, de la grille d'un album sur PC (clé R2 `photos/voyages/<album>/row-…`) ; même principe — lib/gridThumbs.ts |
| `r2_bytes` | BIGINT | Place réellement occupée sur R2 par tous les fichiers de la photo (lib/storageUsage.ts, recalculée toutes les heures) ; compte dans le stockage du compte |

### Table `voyages`
| Colonne | Description |
|---------|-------------|
| `folder` | Identifiant unique (ex: `2024-06-portugal`) |
| `type` | `voyage` par défaut |
| `locations` | JSON array de lieux |
| `participants` | JSON array |
| `day_adresses` | JSON des adresses par jour |
| `picture` | Photo de couverture |
| `spine_color` / `spine_pattern` | Apparence de la carte voyage |

### Tables `addresses`, `pays`, `lieux`
Entités géographiques avec coordonnées GPS. Les photos sont stockées sur Cloudflare R2 (`photos/adresses/<id>/`, `photos/lieux/<id>/`). `addresses.pic_thumbs` (JSONB) : url de chaque photo → url de sa miniature de 640 px (`thumb-…`, à côté de la photo), `null` si elle ne peut pas être créée — lib/addressThumbs.ts ; renvoyée par l’API dans `picThumbs`.

### Tables `face_people`, `photo_faces` (reconnaissance des personnes)
Données **privées** du propriétaire des photos (cf. docs/spec/photos.md, « Reconnaissance des personnes »). `face_people` : `user_id`, `name` (unique par compte, sans casse). `photo_faces` : `photo_id` (ON DELETE CASCADE), `user_id`, cadre `box_x/y/w/h` (0..1), `score`, `descriptor` (empreinte compressée, BYTEA), `thumb` (vignette JPEG), `person_id`, `status` (`unknown` / `suggested` / `auto` / `confirmed` / `ignored`), `similarity`, `rejected_person_ids`. Colonnes liées : `users.faces_enabled`, `photos.faces_scan_src` (image analysée).

### Table `page_views`
Chaque visite enregistrée par le router frontend : `path` + `created_at`.

### Table `settings`
Stockage clé/valeur pour les préférences admin. Actuellement : `admin_notes`.

### Tables `finance_sections`, `finance_transactions`
Suivi de dépenses perso de l'admin (page `/admin/finances`, sans lien avec le reste de l'app). `finance_transactions` : `date`, `label`, `amount` (NUMERIC, négatif = dépense), `section_id` (NULL = non classé, `ON DELETE SET NULL`), `source` (`import`/`manual`), `comment` (texte libre, NULL si vide), `import_hash` (unique par utilisateur, dédoublonne les réimports de relevés). `finance_sections` : `name`, `color_index` (rang de création figé → couleur stable), `position` (ordre manuel), `group_id` (→ `finance_groups`, `ON DELETE SET NULL`). `finance_groups` (« super sections ») : `name`, `color_index`, `position`.

---

## Stockage des photos

### Voyages → Cloudflare R2
- **Bucket** : `photomap-photos`
- **Chemin** : `photos/voyages/{voyage_folder}/{uuid}.webp`
- **Traitement** : max 1400×1400px, qualité WebP 82%, rotation EXIF automatique

### Adresses et Lieux → Cloudflare R2
- **Chemin** : `photos/adresses/{id}/{uuid}.webp` et `photos/lieux/{id}/{uuid}.webp`
- **Traitement** : même pipeline que les voyages (max 1400×1400px, qualité WebP 82%)

> Historiquement stockées sur un repo GitHub public (`photo-map-assets`) servi via jsDelivr — migré vers R2 pour éviter l'exposition publique forcée et l'usage détourné de jsDelivr comme CDN photo (voir `docs/spec/technique.md`, section "migration photos adresses/lieux GitHub → R2").

---

## API REST

Site réservé aux membres : toutes les routes de contenu exigent un jeton (`verifyToken`). Seules restent ouvertes l'authentification / l'inscription, les liens à jeton (envoi par QR code, aperçu de voyage, ZIP d'album), `GET /api/pays`, la photo d'un round du Défi (balise `<img>`), `POST /api/analytics/visit` et `/health`.

### Auth
```
POST /api/auth/login       { username, password } → { token }
POST /api/auth/register    { email, firstName, lastName, username, password, acceptCgu: true } → demande d'inscription (aucun email envoyé, admins notifiés ; 400 cgu_required sans acceptation des CGU)
POST /api/auth/confirm-email          { token } → { token, user } (403 awaiting_approval si demande non validée)
POST /api/auth/resend-confirmation    { email } (403 awaiting_approval si demande non validée)
```
Inscription sur validation : la demande (`pending_registrations`, `approved_at` NULL, 30 jours max) déclenche une notification `registration_request` pour chaque admin ; l'email de confirmation (lien valable 24h) ne part qu'une fois la demande validée dans Admin › Gestion.

### Voyages
```
GET    /api/voyages                         Liste tous les voyages
GET    /api/voyages/by-folder/:folder       Détail voyage par folder
GET    /api/voyages/:id                     Détail voyage par id
POST   /api/voyages/create                  Crée un voyage + upload photos
PUT    /api/voyages/:id                     Met à jour un voyage
DELETE /api/voyages/:id                     Supprime un voyage
PUT    /api/voyages/:id/photos/add          Ajoute des photos à un voyage
PATCH  /api/voyages/:folder/photos/:id/meta Modifie les métadonnées d'une photo
PATCH  /api/voyages/:folder/photos/:id/links Lie une photo à une adresse
DELETE /api/voyages/:folder/photos/:id      Supprime une photo
PUT    /api/voyages/:folder/photos/date      { photoIds, date } : date de plusieurs photos (créateur de l'album ou auteur des photos)
```

### Photos
```
GET /api/photos/all         Toutes les photos (tous voyages), avec albumFolder / albumTitle ; points=1 : position et miniature seulement (globe) ; ids=1,2 : détail de ces photos
GET /api/photos/me/index    « Toutes mes photos » : { ids, dates } de toutes les photos ajoutées par le compte connecté, plus récentes d'abord, sans date à la fin
GET /api/photos/me?ids=…    « Toutes mes photos » : détail des photos demandées (300 max, les siennes seulement) + gridThumb (miniature 400 px) si prête, albumFolder / albumTitle, albumVisibility / albumShared
GET /api/photos/:folder     Photos d'un voyage
GET    /api/photos/:id/edit         Réglages de retouche enregistrés (propriétaire)
GET    /api/photos/:id/edit/source  Image de départ de l'éditeur : fichier d'origine réduit à 4096 px en JPEG s'il existe, sinon version affichée (original de retouche si déjà retouchée)
GET    /api/photos/:id/download-link Lien R2 signé (10 min) vers l'original ou sa version retouchée → { url, fileName } ; { url: null } sans original
GET    /api/photos/:id/download      Version affichée convertie en JPEG (photos sans original, partage natif)
GET    /api/voyages/:folder/originals Originaux d'un album (créateur et membres) → { title, files: [{ name, size, url }], missing } ; ZIP construit par le navigateur (client-zip)
PUT    /api/photos/:id/edit         Enregistre une retouche (image + réglages, multipart)
DELETE /api/photos/:id/edit         Rétablit l'original
PUT    /api/voyages/:voyageId/videos   Ajoute une vidéo (MP4 déjà compressé + aperçu, multipart)
```

### Personnes reconnues (privé, compte connecté seulement — routes/faces.ts)
```
GET    /api/faces/status            Activée ou non, photos analysées / total, visages, personnes, visages à traiter
PUT    /api/faces/settings          { enabled } ; false efface tous les visages et personnes
GET    /api/faces/pending?limit=&ids= Photos à analyser (jamais analysées ou retouchées depuis) → [{ id, url }]
POST   /api/faces/scan              { results: [{ photoId, src, faces: [{ box, descriptor, score, thumb }] }] } (20 max) → visages rapprochés de ses personnes
GET    /api/faces/image/:photoId    Image d'une de ses photos relayée par le serveur (repli si R2 refuse la lecture directe, CORS)
GET    /api/faces/photos/:photoId   Visages d'une de ses photos → { enabled, scanned, faces }
POST   /api/faces/update            { faceIds, action: assign (personId | name) / reject / ignore / clear } → { personId, recognized, faces }
GET    /api/faces/review            ?status=unknown|suggested ou ?personId= : visages à passer en revue (paginé)
GET    /api/faces/people            Ses personnes (nombre de photos, à confirmer, avatar)
PUT    /api/faces/people/:id        { name } : renommer (fusion si le nom existe)
DELETE /api/faces/people/:id        Supprimer (ses visages redeviennent inconnus)
```
« Toutes mes photos » : `GET /api/photos/me/index?person=12` (combinable avec `tag`).

### Adresses
```
GET    /api/addresses         Liste (public) ; filtres facultatifs : username, ids=1,2, top=1
GET    /api/addresses/:id     Détail (public)
POST   /api/addresses         Création + upload photos GitHub (protégé)
PUT    /api/addresses/:id     Mise à jour (protégé)
DELETE /api/addresses/:id     Suppression (protégé)
```

### Pays & Lieux
```
GET/POST/PUT/DELETE /api/pays
GET/POST/PUT/DELETE /api/lieux
```

### Stats & Analytics
```
GET  /api/stats              Statistiques complètes (protégé)
POST /api/analytics/visit    Enregistre une visite (public)
```

### Admin
```
GET /api/admin/notes    Récupère les notes admin (protégé)
PUT /api/admin/notes    Sauvegarde les notes admin (protégé)

GET    /api/admin/registration-requests              Demandes d'inscription en attente
GET    /api/admin/registrations-approval             { required } : validation des inscriptions activée ?
PUT    /api/admin/registrations-approval             { required: boolean } (désactivée : email de confirmation envoyé dès l'inscription)
POST   /api/admin/registration-requests/:id/approve  Valide : envoie l'email de confirmation (409 si pseudo/email pris entre-temps)
DELETE /api/admin/registration-requests/:id          Refuse : supprime la demande, sans email

GET    /api/admin/finance/transactions          Toutes les opérations
POST   /api/admin/finance/transactions          Ajout manuel { date, label, amount, sectionId, comment? }
POST   /api/admin/finance/transactions/import   Import d'un relevé parsé côté client { transactions: [{ date, label, amount, hash }] }
PATCH  /api/admin/finance/transactions/:id      Modifie date/label/amount/sectionId/comment
DELETE /api/admin/finance/transactions/:id
GET    /api/admin/finance/sections
POST   /api/admin/finance/sections              { name }
PATCH  /api/admin/finance/sections/:id          { name?, colorIndex? (0-7) }
DELETE /api/admin/finance/sections/:id          Les lignes redeviennent non classées
PUT    /api/admin/finance/layout                Ordre des groupes + ordre et groupe de chaque section { groups: [id], sections: [{ id, groupId }] }
GET    /api/admin/finance/groups
POST   /api/admin/finance/groups                { name }
PATCH  /api/admin/finance/groups/:id            { name?, colorIndex? (0-7) }
DELETE /api/admin/finance/groups/:id            Les sections redeviennent sans groupe
```
Routes `finance` : `requireAdmin` + scopées par `user_id`.

### Plans de voyage — billets
```
POST   /api/trip-plans/:id/items/:itemId/tickets           { dayDate?, timeOfDay?, transportType?, ... } — sans dayDate : dans « À visiter »
PATCH  /api/trip-plans/:id/tickets/:ticketId               { dayDate?: ISO | null, timeOfDay?: morning|noon|afternoon|evening|night|null, ... }
POST   /api/trip-plans/:id/places/:placeId/join          { join: boolean, participantId? } — « J'y vais » (soi, ou un autre participant)
POST   /api/trip-plans/:id/tickets/:ticketId/join        idem pour un billet
POST   /api/trip-plans/:id/tickets/:ticketId/files          multipart file (+ participantId) : PDF / JPEG / PNG / WebP, 10 Mo, 10 fichiers max
GET    /api/trip-plans/:id/tickets/:ticketId/files/:fileId  Fichier (privé, membres du voyage)
PATCH  /api/trip-plans/:id/tickets/:ticketId/files/:fileId  { participantId: number | null }
DELETE /api/trip-plans/:id/tickets/:ticketId/files/:fileId
PATCH  /api/trip-plans/:id/items/:itemId/agenda-order       { entries: [{ kind: 'place' | 'ticket', id }] } — ordre mêlé d'un moment
POST   /api/trip-plans/:id/items/:itemId/stays              Hébergement { title, checkInDate, checkOutDate (exclue), checkInTime?, checkOutTime?, link?, noteText?, amount?, currency?, priceMode?, latitude?, longitude? }
PATCH  /api/trip-plans/:id/stays/:stayId                   mêmes champs (partiels)
DELETE /api/trip-plans/:id/stays/:stayId
POST   /api/trip-plans/:id/stays/:stayId/join              { join, participantId? } ou { everyone } — qui dort là
POST   /api/trip-plans/:id/items/:itemId/day-notes          { dayDate, timeOfDay?, text } — note de journée (sans timeOfDay : « À caler »)
PATCH  /api/trip-plans/:id/day-notes/:noteId               { text?, timeOfDay? }
DELETE /api/trip-plans/:id/day-notes/:noteId
POST   /api/trip-plans/:id/places/:placeId/files          Billet joint à une adresse (comme …/tickets/:ticketId/files)
GET|PATCH|DELETE /api/trip-plans/:id/places/:placeId/files/:fileId
POST   /api/trip-plans/:id/stays/:stayId/files            Réservation jointe à un hébergement
GET|PATCH|DELETE /api/trip-plans/:id/stays/:stayId/files/:fileId
```

### Plans de voyage — adresses, accès, partage
```
POST   /api/trip-plans/:id/items/:itemId/places   { title, typeOfAdress?, latitude?, longitude? (ensemble ou rien), addressText?, addressId?, photoUrl?, dayDate?, timeOfDay? } — tous les participants inscrits
PATCH  /api/trip-plans/:id/places/:placeId        { noteText?, amount?, currency?, priceMode?, dayDate?, timeOfDay?, typeOfAdress? }
GET    /api/trip-plans/resolve/:key               Adresse d'une page (slug, ou ancien numéro) → { id, slug } (participants ; sinon 404)
POST   /api/trip-plans/:id/duplicate              Copie « … (copie) » → { id, slug }
POST   /api/trip-plans/:id/public-link            Lien public de l'aperçu → { token } (créé ou repris)
DELETE /api/trip-plans/:id/public-link            Désactive le lien (participants pouvant modifier)
GET    /api/public/trip-plans/:token              Aperçu public, sans compte (comptes et noms de fichiers masqués)
PATCH  /api/trip-plans/:id/participants/:pid      { displayName } — renommer un participant sans compte (créateur)
POST   /api/trip-plans/:id/invitation             { accept: boolean } — réponse de l'invité (refus : retiré de partout, ses fichiers supprimés)
POST   /api/trip-plans/:id/leave                  Quitter le voyage (pas le créateur), même nettoyage
POST   /api/trip-plans/:id/archive                { archived: boolean } — archiver / désarchiver pour soi (onglet « Archivés » de la liste)
```
Invités en attente (`trip_participants.invite_status = 'pending'`) : voyage visible, pas modifiable. Plan d'exemple : copie du modèle `TRIP_EXAMPLE_PLAN_SLUG` (env, par défaut `WhLbqWbDKVaUAXB1`) donnée une fois par compte à la 1re visite de la liste (`users.trip_example_seeded`) ; le modèle n'est supprimable que par un admin.

### Retouche des vidéos
```
GET    /api/photos/:id/video-edit             Réglages enregistrés + dimensions / durée de la vidéo de départ
GET    /api/photos/:id/video-edit/source      Vidéo de départ (l'original si déjà retouchée)
PUT    /api/photos/:id/video-edit             multipart video (MP4) + poster (JPEG) + settings, width, height, duration
POST   /api/photos/:id/video-edit/revert      multipart poster — rétablit l'original
```
Propriétaire de la vidéo seulement. Original conservé dans `photos."originalPhoto"` (supprimé avec la vidéo).

### Offre Premium
```
GET /api/users/me/plan                 Offre du compte { plan, isPremium, limits, premiumUntil, endedAt, deletionAt, usedMb, priceEurPerMonth }
POST /api/users/me/plan/cancel         Résilier : premium jusqu'à premium_until, sans renouvellement (400 sans date de fin)
POST /api/users/me/plan/resume         Revenir sur la résiliation
PUT /api/admin/users/:username/plan    Admin : { plan: 'premium' | 'free', until?: ISO date future | null }
```
Limites par offre : `backend/src/lib/plans.ts` (fin du premium, délai de 15 jours et suppression au-delà de 10 Go : `runPremiumLifecycle`, au démarrage puis toutes les heures).

> Toutes les routes de modification nécessitent `Authorization: Bearer <token>`.

---

## Variables d'environnement

### Backend (`backend/.env`)
```env
PORT=3001
NODE_ENV=development

ADMIN_USERNAME=...
ADMIN_PASSWORD=...
JWT_SECRET=...
JWT_EXPIRATION=7d

DATABASE_URL=postgresql://...@...neon.tech/neondb?sslmode=require

R2_ACCOUNT_ID=...
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
R2_BUCKET_NAME=photomap-photos
R2_PUBLIC_URL=https://pub-xxx.r2.dev

CF_API_TOKEN=...        # Optionnel — stats R2 dans la page profil
CF_ANALYTICS_SITE_TAG=... # Optionnel
TRIP_EXAMPLE_PLAN_SLUG=... # Optionnel — voyage modèle du plan d'exemple (défaut : WhLbqWbDKVaUAXB1)
```

### Frontend (`.env`)
```env
VITE_API_URL=http://localhost:3001/api
```

---

## Lancer le projet en développement

```bash
npm install                  # Dépendances frontend
cd backend && npm install    # Dépendances backend

npm run dev:full             # Frontend (port 5173) + Backend (port 3001) simultanément

cd backend && npm run thumbs:backfill            # Compte les miniatures manquantes (albums, adresses)
cd backend && npm run thumbs:backfill -- --go    # Les crée (⚠️ base et stockage de backend/.env)
```

Le frontend proxifie `/api` vers le backend en dev.

---

## Flux : ajouter un voyage avec photos

1. L'admin se connecte → JWT stocké dans le store Pinia
2. Formulaire de création voyage → `voyageService.createVoyage()`
3. `POST /api/voyages/create` : multer capture les fichiers en mémoire
4. Backend : extraction EXIF (GPS, date, appareil) → compression Sharp → upload R2
5. Insertion en DB PostgreSQL : une ligne par photo dans `photos`, une dans `voyages`
6. Frontend recharge → Leaflet affiche les markers GPS, galerie affiche les WebP R2

---

## Notes importantes

- **Un seul compte admin** : credentials en variables d'env, pas de gestion multi-utilisateurs
- **Composants globaux** : tous les `BaseXxx` sont auto-enregistrés dans `main.ts`
- **Déploiement** : voir `DEPLOIEMENT.md` pour l'architecture cloud complète
