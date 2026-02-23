# Configuration Cloudinary - Checklist Rapide

## ✅ Étapes de Configuration

### 1. **Créer un compte Cloudinary** (5 min)

- [ ] Allez sur https://cloudinary.com
- [ ] Inscrivez-vous (gratuit)
- [ ] Confirmez votre email
- [ ] Connectez-vous

### 2. **Récupérer les identifiants** (2 min)

- [ ] Allez à https://console.cloudinary.com
- [ ] Notez votre **Cloud Name** (en gros en haut du dashboard)
- [ ] Cliquez sur "API Keys" pour voir votre **API Key**

### 3. **Créer un Upload Preset** (3 min)

- [ ] Dans Cloudinary Dashboard: **Settings** → **Upload**
- [ ] Cliquez **Add upload preset**
- [ ] Nom: `photo-map` (ou votre préférence)
- [ ] Mode: **Unsigned** ← Important pour le frontend!
- [ ] Save
- [ ] Notez le nom du preset

### 4. **Configurer votre application** (2 min)

**A. Créez/Modifiez le fichier `.env` à la racine du projet:**

```env
# Fichier: .env (à la racine du projet)
VITE_CLOUDINARY_CLOUD_NAME=votre-cloud-name
VITE_CLOUDINARY_UPLOAD_PRESET=photo-map
VITE_CLOUDINARY_API_KEY=votre-api-key
```

**B. Backend seulement - Modifiez `backend/.env`:**

```env
# Fichier: backend/.env
CLOUDINARY_CLOUD_NAME=votre-cloud-name
CLOUDINARY_API_KEY=votre-api-key
CLOUDINARY_API_SECRET=votre-api-secret
```

⚠️ **IMPORTANT:** L'API Secret doit UNIQUEMENT être dans le backend, jamais exposé au frontend!

### 5. **Redémarrer l'application** (1 min)

- [ ] Arrêtez les serveurs (Ctrl+C)
- [ ] Redémarrez: `npm run dev:full`

### 6. **Tester l'intégration** (2 min)

- [ ] Ouvrez http://localhost:5173/cloudinary-example
- [ ] Vous devriez voir une image d'exemple
- [ ] Testez l'upload avec le bouton

## 🎯 Fichiers Créés

| Fichier                                      | Description                          |
| -------------------------------------------- | ------------------------------------ |
| `src/config/cloudinaryConfig.ts`             | Configuration Cloudinary             |
| `src/services/cloudinaryService.ts`          | Service pour uploads/transformations |
| `src/components/ui-kit/CloudinaryImage.vue`  | Composant pour afficher images       |
| `src/components/ui-kit/CloudinaryUpload.vue` | Composant pour uploader images       |
| `src/services/photosService.ts`              | Mis à jour avec support Cloudinary   |
| `backend/src/routes/cloudinary.ts`           | Routes backend Cloudinary            |
| `CLOUDINARY_SETUP.md`                        | Documentation complète               |

## 💡 Utilisation Rapide

### Afficher une image:

```vue
<CloudinaryImage public-id="photos/ma-photo" transformation="medium" />
```

### Uploader une image:

```vue
<CloudinaryUpload folder="photos/mes-voyages" @uploaded="onImagesUploaded" />
```

## 🆘 Si ça ne marche pas?

**Erreur: "Upload preset not configured"**

- Vérifiez que `VITE_CLOUDINARY_UPLOAD_PRESET` est dans votre `.env`
- Redémarrez le serveur après modification de `.env`

**Images non affichées**

- Vérifiez le `Cloud Name` est correct
- Vérifiez le `public_id` existe sur Cloudinary
- Ouvrez la console du navigateur (F12) pour les erreurs

**Page d'exemple vierge**

- Allez à http://localhost:5173/cloudinary-example
- Ouvrez la console (F12) pour les erreurs
- Vérifiez la configuration `.env`

## 📊 Tarification Gratuite

- ✅ 25 000 images/mois
- ✅ 2 GB stockage
- ✅ 5 GB bande passante/mois
- ✅ Transformations illimitées

## 🔗 Ressources

- [Dashboard Cloudinary](https://console.cloudinary.com)
- [Documentation complète: CLOUDINARY_SETUP.md](./CLOUDINARY_SETUP.md)
- [API Cloudinary](https://cloudinary.com/documentation)

---

**Configuration terminée?** Testez sur http://localhost:5173/cloudinary-example! 🎉
