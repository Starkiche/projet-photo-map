# Intégration Cloudinary - Guide Complet

## 📋 Vue d'ensemble

Ce guide explique comment utiliser Cloudinary pour stocker et servir vos images dans l'application photo-map.

## 🚀 Configuration Initiale

### Étape 1: Créer un compte Cloudinary

1. Allez sur [cloudinary.com](https://cloudinary.com)
2. Créez un compte gratuitement
3. Confirmez votre email
4. Connectez-vous et allez au [Dashboard](https://console.cloudinary.com)

### Étape 2: Récupérer vos identifiants

Sur votre Dashboard Cloudinary, notez:

- **Cloud Name** (visible en gros en haut)
- **API Key** (dans Settings > API Keys)

### Étape 3: Créer un Upload Preset

Pour permettre les uploads depuis le frontend sans expose votre API Secret:

1. Allez à **Settings > Upload**
2. Cliquez **Add upload preset**
3. Nommez-le (ex: `photo-map`)
4. Mode: **Unsigned** (recommandé pour le frontend)
5. **Save**

Notez le nom de votre Upload Preset.

### Étape 4: Configurer les variables d'environnement

**Frontend (.env):**

```env
VITE_CLOUDINARY_CLOUD_NAME=votre-cloud-name
VITE_CLOUDINARY_UPLOAD_PRESET=votre-upload-preset
VITE_CLOUDINARY_API_KEY=votre-api-key
```

**Backend (.env):**

```env
CLOUDINARY_CLOUD_NAME=votre-cloud-name
CLOUDINARY_API_KEY=votre-api-key
CLOUDINARY_API_SECRET=votre-api-secret
```

> ⚠️ **Important**: L'API Secret doit UNIQUEMENT être sur le backend, jamais exposé au frontend!

## 📦 Fichiers Créés

### Frontend:

- **`src/config/cloudinaryConfig.ts`** - Configuration Cloudinary
- **`src/services/cloudinaryService.ts`** - Logique métier CloudinaryService
- **`src/components/ui-kit/CloudinaryImage.vue`** - Composant image avec transformations
- **`src/components/ui-kit/CloudinaryUpload.vue`** - Composant upload
- **`src/services/photosService.ts`** - Mis à jour avec fonctions Cloudinary

### Backend:

- **`backend/src/routes/cloudinary.ts`** - Routes pour les opérations sécurisées

## 💻 Utilisation

### 1. Afficher une image Cloudinary

```vue
<template>
  <CloudinaryImage public-id="photos/mes-voyages/photo-marseille" alt="Photo de Marseille" transformation="medium" />
</template>

<script setup lang="ts">
import CloudinaryImage from '@/components/ui-kit/CloudinaryImage.vue'
</script>
```

**Transformations disponibles:**

- `thumbnail` - 200x200 (aperçu)
- `medium` - 600x600 (affichage normal)
- `large` - 1200x1200 (grande résolution)
- `fullSize` - Résolution originale optimisée

### 2. Uploader une image

```vue
<template>
  <CloudinaryUpload
    folder="photos/mes-voyages"
    :tags="['voyage-2025', 'marseille']"
    @uploaded="onImagesUploaded"
    @error="onUploadError"
  />
</template>

<script setup lang="ts">
const onImagesUploaded = (files) => {
  console.log('Images uploadées:', files)
  // files[0].publicId - L'ID à stocker dans votre DB
  // files[0].url - L'URL de l'image
}

const onUploadError = (error) => {
  console.error('Erreur upload:', error)
}
</script>
```

### 3. Utiliser le CloudinaryService directement

```typescript
import { CloudinaryService } from '@/services/cloudinaryService'

// Générer une URL
const url = CloudinaryService.getImageUrl('photos/marseille-2025', 'medium')

// Upload manuel
const result = await CloudinaryService.uploadImage(file, {
  folder: 'photos/voyages',
  tags: ['voyage', ' marseille']
})

// URL personnalisée avec transformations
const customUrl = CloudinaryService.getCustomImageUrl('photo-id', {
  width: 800,
  height: 600,
  crop: 'fill',
  quality: 'auto'
})
```

## 🎨 Transformations Avancées

Vous pouvez modifier les transformations dans `cloudinaryConfig.ts`:

```typescript
transformations: {
  thumbnail: {
    width: 200,
    height: 200,
    crop: 'fill',
    gravity: 'auto',
    quality: 'auto'
  },
  // ... autres transformations
}
```

**Paramètres courants:**

- `width` / `height` - Dimensions en pixels
- `crop` - `fill`, `fit`, `crop`, `limit`, `thumb`
- `gravity` - `auto`, `face`, `faces`, `center`, `north`, `south`, `east`, `west`
- `quality` - `auto`, `best`, `default`, chiffre (1-100)
- `format` - `auto`, `webp`, `jpg`, `png`, `gif`

[Voir la doc Cloudinary](https://cloudinary.com/documentation/transformation_reference)

## 🔐 Sécurité

### Frontend (Unsigned uploads):

✅ Upload Preset non signé
✅ Pas de secret exposé
✅ Limité par les règles Cloudinary

### Backend (Signed uploads):

✅ Signature serveur requise
✅ API Secret secret
✅ Plus de contrôle et de restrictions possibles

## 📊 Tarification

Plan gratuit Cloudinary:

- ✅ 25 000 images gratuites/mois
- ✅ 2 GB stockage
- ✅ 5 GB bande passante/mois
- ✅ Transformations illimitées
- ✅ Support communauté

## 🔗 Ressources

- [Dashboard Cloudinary](https://console.cloudinary.com)
- [Documentation Cloudinary](https://cloudinary.com/documentation)
- [Rapid API Reference](https://cloudinary.com/documentation/cloudinary_api_reference)
- [Transformation Reference](https://cloudinary.com/documentation/transformation_reference)

## 🆘 Dépannage

### "Upload preset not configured"

```
Vérifiez que VITE_CLOUDINARY_UPLOAD_PRESET est défini dans .env
```

### Images non affichées

```
Vérifiez:
1. Le Cloud Name est correct
2. Le public_id existe sur Cloudinary
3. Les CORS sont autorisées (par défaut OK)
```

### Erreur de signature (Backend)

```
Vérifiez que CLOUDINARY_API_SECRET est correctement défini dans .env du backend
```

## 📝 Prochaines Étapes

1. **Migration des images existantes:**
   - Créer un script pour uploader les 25k images gratuites
   - Mettre à jour les JSON de photos

2. **Optimisations:**
   - Lazy loading des images
   - Progressive JPEG
   - WebP avec fallback

3. **Stockage détaché:**
   - Sauvegarder les public_id dans la base de données
   - Permettre les suppressions via admin panel

4. **Transformations avancées:**
   - Filters et effets artistiques
   - Détection de visages
   - Watermarks automatiques

---

**Questions ou problèmes?** Consultez la [documentation Cloudinary](https://cloudinary.com/documentation) ou créez une issue!
