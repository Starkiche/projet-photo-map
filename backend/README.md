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
