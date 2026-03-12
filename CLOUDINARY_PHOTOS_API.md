# Chargement des photos depuis Cloudinary

## Architecture

### Structure Cloudinary

```
photos/
├── voyages/
│   ├── 2025-11-marseille/
│   │   ├── IMG_8779.jpg
│   │   ├── IMG_8780.jpg
│   │   └── dataPhotos.json
│   ├── 2025-12-marrakech/
│   │   ├── IMG_9008.jpg
│   │   └── dataPhotos.json
│   └── dataVoyages.json
```

### Architecture API

**Backend (Node.js/Express)**

- Nouvel endpoint: `GET /api/photos/:folder`
- Récupère le `dataPhotos.json` depuis Cloudinary (raw file)
- Transforme les URLs des images pour utiliser Cloudinary Service avec optimisations

**Frontend (Vue 3)**

- Service `photosService.ts` mis à jour
- Charge les photos via l'endpoint backend
- Fallback vers fichiers locaux si l'API n'est pas disponible

## Flux de récupération des photos

### 1. Chargement d'un voyage spécifique

```typescript
import { loadSpecificFolderPhotos } from '@/services/photosService'

// Utilisation
const photos = await loadSpecificFolderPhotos('2025-11-marseille')
// Retourne: IPhoto[] avec URLs Cloudinary optimisées
```

**Flux interne:**

```
Frontend (/photos/:folder)
    ↓
Backend /api/photos/:folder
    ↓
Récupère: https://res.cloudinary.com/{cloudName}/raw/upload/photos/voyages/{folder}/dataPhotos.json
    ↓
Transforme les URLs thumb/full vers Cloudinary Service
    ↓
Retourne les photos enrichies
```

### 2. Chargement tous les voyages

```typescript
import { loadPhotosFromAllFolders } from '@/services/photosService'

const allPhotos = await loadPhotosFromAllFolders()
```

**Flux interne:**

```
Frontend
    ↓
API /api/voyages (récupère dataVoyages.json)
    ↓
Pour chaque voyage:
  API /api/photos/:folder
    ↓
Retourne toutes les photos enrichies
```

## Format des images retournées

Chaque photo retournée a ce format (interface `IPhoto`):

```typescript
{
  id: 1,
  title: "Marseille - Photo 1",
  thumb: "https://res.cloudinary.com/{cloudName}/image/upload/w_400,h_400,c_fill,q_auto,f_auto/photos/voyages/2025-11-marseille/IMG_8779.jpg",
  full: "https://res.cloudinary.com/{cloudName}/image/upload/q_auto,f_auto/photos/voyages/2025-11-marseille/IMG_8779.jpg",
  type: "image",
  latitude: 43.2965,
  longitude: 5.3698,
  size: 2.5,
  date: "2025-11-01",
  isDisplayedOnHomePage: false,
  cameraModel: "iPhone 13",
  largeurPX: 4000,
  longueurPX: 3000
}
```

## Optimisations Cloudinary appliquées

### Thumbnails

- Dimension: 400x400px
- Crop: fill (remplissage intelligent)
- Quality: auto
- Format: auto

### Full size

- Quality: auto (optimise selon le navigateur)
- Format: auto (webp, jpg selon support navigateur)

## Configuration requise

### Backend `.env`

```dotenv
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
```

### Frontend `.env.local`

```dotenv
VITE_API_URL=http://localhost:3001
VITE_CLOUDINARY_CLOUD_NAME=your-cloud-name
```

## Migration depuis les fichiers locaux

### Avant

```
/public/photos/2025-11-marseille/IMG_8779.jpg
/public/photos/2025-11-marseille/dataPhotos.json
```

### Après (Cloudinary)

```
URL: https://res.cloudinary.com/{cloudName}/raw/upload/photos/voyages/2025-11-marseille/dataPhotos.json
URL: https://res.cloudinary.com/{cloudName}/image/upload/.../photos/voyages/2025-11-marseille/IMG_8779.jpg
```

## Déploiement des fichiers sur Cloudinary

### Structure requise

- Importer dans Cloudinary: `photos/voyages/{folder}/`
- Pour les fichiers JSON: utiliser le type "raw"
- Pour les images: utiliser le type "image"

### Exemple d'upload

```bash
# Via API Cloudinary
curl -X POST https://api.cloudinary.com/v1_1/{cloud_name}/raw/upload \
  -F "file=@dataPhotos.json" \
  -F "folder=photos/voyages/2025-11-marseille" \
  -F "upload_preset={preset_name}"
```

## Gestion des erreurs

L'API dispose d'un fallback vers les fichiers locaux:

1. Premier essai: `/api/photos/:folder`
2. Si échoue: `/photos/{folder}/dataPhotos.json` (local)

```typescript
// Dans photosService.ts
async function loadSpecificFolderPhotos(folder: string) {
  try {
    return await loadPhotosFromAPI(folder)
  } catch (error) {
    console.warn(`Fallback vers fichiers locaux...`)
    return await loadLocalPhotos(folder)
  }
}
```

## Notes importantes

1. **IDs des photos**: Maintenir la structure `photos/voyages/{folder}/{filename}`
2. **Format des URLs**: Les URLs doivent rester cohérentes pour les transformations
3. **Caching**: Cloudinary cache les images transformées automatiquement
4. **Performance**: Les URLs optimisées réduisent de 60-80% la taille des images

## Fichiers modifiés

- `backend/src/server.ts`: Nouvel endpoint `/api/photos/:folder`
- `src/services/photosService.ts`: Mise à jour pour charger depuis l'API
- `.env.local`: Configuration frontend
