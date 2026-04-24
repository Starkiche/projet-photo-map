# Backend README

## Installation et démarrage

```bash
# Installer les dépendances
cd backend
npm install

# Démarrer le serveur en développement
npm run dev
```

Le serveur tourne sur `http://localhost:3001`

## Endpoints disponibles

### Authentification (public)

- `POST /api/auth/login` - Connexion
- `POST /api/auth/register` - Inscription

### Adresses (public en lecture, protégé en écriture)

- `GET /api/addresses` - Récupérer toutes les adresses
- `GET /api/addresses/:id` - Récupérer une adresse
- `POST /api/addresses` - Créer une adresse (nécessite token)
- `PUT /api/addresses/:id` - Mettre à jour une adresse (nécessite token)
- `DELETE /api/addresses/:id` - Supprimer une adresse (nécessite token)

### Voyages (public en lecture, protégé en écriture)

- `GET /api/voyages` - Récupérer tous les voyages
- `GET /api/voyages/:id` - Récupérer un voyage
- `POST /api/voyages` - Créer un voyage (nécessite token)
- `PUT /api/voyages/:id` - Mettre à jour un voyage (nécessite token)
- `DELETE /api/voyages/:id` - Supprimer un voyage (nécessite token)

### Stats (protégé)

- `GET /api/stats` - Statistiques complètes (nécessite token)
  - Comptages SQLite : voyages, photos, adresses, pays + liste des pays
  - Stockage R2 : taille totale, nombre d'objets, requêtes Class A/B du mois (nécessite `CF_API_TOKEN`)

### Analytics (public)

- `POST /api/analytics/visit` - Enregistrer une visite
  - Body : `{ "path": "/accueil" }`
  - Appelé automatiquement par le router frontend à chaque navigation
  - Stocké dans la table SQLite `page_views`

## Données de test

Utilisateurs de test (en mémoire pour l'instant) :

- username: `admin`, password: `admin123`
- username: `user`, password: `user123`

## Authentification

Les routes protégées nécessitent un header:

```
Authorization: Bearer <token>
```

Le token est obtenu lors de la connexion via `/api/auth/login`
