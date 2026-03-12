# Guide d'upload des photos vers Cloudinary

## Structure du système

Avec le nouveau système, voici comment les photos sont gérées :

### 1. **Local** (avant upload)

```
photoMap-photos/
└── 2025-05-levant/
    ├── 20250508_092716.jpg
    ├── 20250508_093357.jpg
    ├── 20250508_093639.jpg
    └── ... autres photos
```

### 2. **Cloudinary** (après upload)

```
photos/voyages/2025-05-levant/
├── 20250508_092716_my2cih.jpg    ← Le public_id réel (avec suffixe Cloudinary)
├── 20250508_093357_a1b2c3.jpg
├── 20250508_093639_x9y8z7.jpg
└── dataPhotos.json               ← Métadonnées complètes (stockées sur Cloudinary)
```

### 3. **dataPhotos.json** (structure)

Le fichier `dataPhotos.json` contient :

```json
[
  {
    "id": 1,
    "title": "2025-05-levant - Photo 1",
    "thumb": "https://res.cloudinary.com/{cloudName}/image/upload/w_400,h_400,c_fill,q_auto,f_auto/.../photos/voyages/photos/voyages/2025-05-levant/20250508_092716_my2cih.jpg",
    "full": "https://res.cloudinary.com/{cloudName}/image/upload/q_auto,f_auto/.../photos/voyages/photos/voyages/2025-05-levant/20250508_092716_my2cih.jpg",
    "publicId": "photos/voyages/2025-05-levant/20250508_092716_my2cih",
    "type": "image",
    "latitude": 43.1365387,
    "longitude": 6.3674954999999995,
    "size": 2.5,
    "date": "08-05-2025",
    "isDisplayedOnHomePage": false,
    "cameraModel": "SM-G991B",
    "largeurPX": 2268,
    "longueurPX": 4032
  }
  // ... autres photos
]
```

**Points clés :**

- ✅ `thumb` et `full` : URLs Cloudinary **complètes et optimisées**
- ✅ `publicId` : Le public_id réel retourné par Cloudinary (avec le suffixe aléatoire)
- ✅ Métadonnées EXIF : Extraites automatiquement (dimensions, appareil photo, GPS, date, etc.)

## Utilisation

### Prérequis

1. **Variables d'environnement configurées** :

   Le script charge automatiquement les variables de :
   - `.env.local` (à la racine du projet - priorité 1)
   - `.env` (à la racine - priorité 2)
   - `backend/.env` (très priorité 3)

   Les variables nécessaires :

   ```env
   CLOUDINARY_CLOUD_NAME=dpikr7x83
   CLOUDINARY_API_KEY=722845782841428
   CLOUDINARY_API_SECRET=lEQAsv1UZN-o0erPgCAZPTref4g
   ```

   ✅ Ces variables sont déjà dans `backend/.env` - aucune configuration supplémentaire nécessaire !

2. **Dépendances installées** :

   ```bash
   npm install
   ```

   Les dépendances requises sont déjà dans `package.json` :
   - `cloudinary`
   - `exif-parser` (extraction EXIF)
   - `sharp` (dimensions images)
   - `dotenv` (charger variables d'environnement)

### Commande d'upload

```bash
npm run upload:photos <chemin-dossier-photos>
```

**Exemple :**

```bash
npm run upload:photos "D:\Martin\projet-photo\photoMap-photos\2025-05-levant"
```

### Processus d'upload

Le script fait automatiquement :

1. ✅ **Scanne** le dossier pour les photos (JPG, PNG, MP4, etc.)
2. ✅ **Extrait** les métadonnées EXIF (dimensions, date, GPS, modèle camera)
3. ✅ **Upload** chaque photo sur Cloudinary avec le chemin : `photos/voyages/{folder}/`
4. ✅ **Récupère** les public_ids réels retournés par Cloudinary
5. ✅ **Génère** le fichier `dataPhotos.json` avec :
   - URLs Cloudinary optimisées (thumb + full)
   - Public IDs avec suffixes (\_my2cih, etc.)
   - Métadonnées complètes
6. ✅ **Upload** le `dataPhotos.json` sur Cloudinary

### Résultat

```
✨ SUCCESS!

📊 Résumé:
   - 256 photos uploadées
   - Destination: photos/voyages/2025-05-levant
   - dataPhotos.json synchronisé
   - 234 photos avec coordonnées GPS

🔗 URL Cloudinary:
   https://res.cloudinary.com/{cloudName}/raw/upload/photos/voyages/2025-05-levant/dataPhotos.json
```

## Backend - Récupération des photos

### Endpoint

```
GET /api/photos/:folder
```

**Exemple :**

```
GET /api/photos/2025-05-levant
```

### Réponse

Le backend :

1. Récupère le `dataPhotos.json` depuis Cloudinary
2. Retourne directement les données (URLs et public_ids déjà présents)

**Avantages :**

- ✅ Pas besoin de chercher les public_ids
- ✅ URLs déjà optimisées
- ✅ Plus rapide et plus fiable

### Flow complet

```
Frontend
  ↓
GET /api/photos/2025-05-levant
  ↓
Backend récupère dataPhotos.json depuis Cloudinary
  ↓
Retourne les données (avec URLs optimisées)
  ↓
Frontend affiche les photos avec les URLs Cloudinary
```

## Étapes suivantes (À faire manuellement)

Après un upload, le script suggère :

1. **Vérifier** les URL générées
2. **Compléter** les titres dans `dataPhotos.json` si besoin (en mettant à jour Cloudinary)
3. **Sélectionner** les photos pour la homepage (`isDisplayedOnHomePage: true`)

## Notes supplémentaires

### À propos des suffixes Cloudinary

Cloudinary ajoute automatiquement un suffixe aléatoire aux public_ids pour les unicité :

- `20250508_092716` devient `20250508_092716_my2cih`
- c'est **normal et voulu**
- le script gère ça automatiquement

### Réactivité

Les photos sont disponibles immédiatement après upload

- Cloudinary indexe très rapidement
- Pas de délai pour la récupération des URLs

### Limitations

Actuellement :

- Max 500 fichiers par dossier (SDK Cloudinary par défaut)
- Extension si nécessaire via `max_results`

## Troubleshooting

### Erreur : "Cloudinary API secret not configured"

→ Vérifier le `.env` et relancer le script

### Erreur : "Failed to upload photo"

→ Vérifier les credentials Cloudinary et la connexion internet

### Photos manquantes dans dataPhotos.json

→ Vérifier que les fichiers ont les extensions supportées (.jpg, .png, .mp4, etc.)
