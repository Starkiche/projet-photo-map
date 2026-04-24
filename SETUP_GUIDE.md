# Guide de démarrage - photo-map avec Backend

## 🚀 Installation initiale

### 1. Installer les dépendances du backend

```bash
npm run backend:install
```

## 🎯 Démarrer le projet complet

Pour lancer **à la fois le frontend et le backend** en développement :

```bash
npm run dev:full
```

Cela va lancer :

- **Frontend** : http://localhost:5173 (Vite)
- **Backend** : http://localhost:3001 (Express)

## 🔄 Démarrer les serveurs individuellement

### Frontend uniquement

```bash
npm run dev
```

### Backend uniquement

```bash
npm run backend:dev
```

## 🔐 Authentification

### Utilisateurs de test

Vous disposez de deux comptes pour tester :

| Username | Password   |
| -------- | ---------- |
| `admin`  | `admin123` |
| `user`   | `user123`  |

### Comment s'authentifier

1. Cliquez sur le bouton **"Connexion"** dans la barre de navigation (coin supérieur droit)
2. Choisissez entre **Connexion** ou **Inscription**
3. Utilisez les identifiants de test ci-dessus
4. Le token JWT sera sauvegardé localement (localStorage)

## 📁 Structure du projet

```
photo-map/
├── src/                           # Frontend Vue 3
│   ├── components/
│   │   ├── app/
│   │   │   └── AuthModal.vue     # Modal d'authentification
│   │   └── ...
│   ├── stores/
│   │   └── authStore.ts          # Store Pinia pour l'auth
│   └── ...
├── backend/                       # Backend Express
│   ├── src/
│   │   ├── routes/
│   │   │   ├── auth.ts           # Routes d'authentification
│   │   │   ├── addresses.ts      # Routes pour les adresses
│   │   │   ├── voyages.ts        # Routes pour les voyages
│   │   │   ├── stats.ts          # GET /api/stats (SQLite + R2 via CF GraphQL)
│   │   │   └── analytics.ts      # POST /api/analytics/visit (compteur visites)
│   │   ├── middleware/
│   │   │   └── auth.ts           # Middleware JWT
│   │   └── server.ts             # Point d'entrée
│   ├── package.json
│   └── .env
└── .env                          # Variables d'environnement (frontend)
```

## 📊 Page Profil & Statistiques

La page `/profil` est accessible uniquement quand on est connecté (icône compte → "Mon profil").

Elle affiche :
- **Contenu** : nombre de voyages, photos, adresses, destinations
- **Destinations visitées** : liste de tous les pays en base
- **Stockage R2** : espace utilisé, nombre d'objets, requêtes Class A/B du mois
- **Visites** : pages vues ce mois, total cumulé, top pages

### Fonctionnement des analytics (visites)

Le tracking des visites fonctionne entièrement en local via SQLite — aucun service tiers requis.

**Flux** :
1. L'utilisateur navigue → le router Vue (`afterEach`) envoie un `POST /api/analytics/visit` avec le path courant
2. Le backend insère une ligne dans la table `page_views` (path + timestamp)
3. La page profil agrège ces données : vues ce mois, total, top pages

**Table SQLite** :
```sql
page_views (id, path TEXT, created_at TEXT)
```

### Fonctionnement des stats R2 (optionnel)

La section stockage R2 nécessite un Cloudflare API Token avec la permission **Account Analytics: Read**.

1. Créer le token sur [dash.cloudflare.com/profile/api-tokens](https://dash.cloudflare.com/profile/api-tokens)
2. L'ajouter dans `backend/.env` :
   ```
   CF_API_TOKEN=ton_token_ici
   ```
3. Le backend interroge l'API GraphQL Cloudflare pour récupérer :
   - Taille totale du bucket (`payloadSize`)
   - Nombre d'objets (`objectCount`)
   - Requêtes Class A (writes : PUT, LIST…) et Class B (reads : GET…)

Sans `CF_API_TOKEN`, la section R2 affiche un message d'info mais le reste de la page fonctionne normalement.

## 🔌 Configuration des URLs

- **Frontend** → Edition de `.env` à la racine

  ```
  VITE_API_URL=http://localhost:3001
  ```

- **Backend** → Edition de `backend/.env`
  ```
  PORT=3001
  JWT_SECRET=your_super_secret_key_change_in_production
  JWT_EXPIRATION=7d
  ```

## 📝 API Endpoints

### Authentification (publique)

- `POST /api/auth/login` - Connexion
- `POST /api/auth/register` - Inscription

### Adresses

- `GET /api/addresses` - Récupérer tout (public)
- `GET /api/addresses/:id` - Récupérer une (public)
- `POST /api/addresses` - Créer (protégé)
- `PUT /api/addresses/:id` - Mettre à jour (protégé)
- `DELETE /api/addresses/:id` - Supprimer (protégé)

### Voyages

- `GET /api/voyages` - Récupérer tout (public)
- `GET /api/voyages/:id` - Récupérer un (public)
- `POST /api/voyages` - Créer (protégé)
- `PUT /api/voyages/:id` - Mettre à jour (protégé)
- `DELETE /api/voyages/:id` - Supprimer (protégé)

## 🔄 Passage au production (migrations futures)

Actuellement, le backend lit/écrit les données en JSON (`public/adresses/dataAdresses.json` et `public/voyages/dataVoyages.json`).

Pour passer à une vraie BDD :

1. Remplacer le chargement JSON par des requêtes BDD dans les routes
2. Implémenter une vraie table Users avec hachage de password
3. Configurer la BDD (MongoDB, PostgreSQL, etc.)
4. Adapter les variables d'environnement

**Les appels API du frontend ne changeront pas** car ils pointent déjà sur les endpoints du backend !

## 🐛 Dépannage

### Le backend ne démarre pas

```bash
cd backend && npm install
```

### Erreur CORS

Vérifiez que le backend tourne bien sur le port 3001 et que `VITE_API_URL` est correct

### Le token n'est pas transmis

Vérifiez que le header `Authorization: Bearer <token>` est envoyé par le frontend

## 📚 Prochaines étapes

1. **Connecter une vraie BDD** (MongoDB, PostgreSQL, etc.)
2. **Ajouter le hachage des mots de passe** (bcrypt)
3. **Gérer la persistance du token** (refresh tokens)
4. **Valider les données** (validation schemas)
5. **Ajouter des logs** pour le debugging
6. **Écrire des tests** pour le backend
7. **Deployer** sur un serveur (Heroku, Railway, etc.)
