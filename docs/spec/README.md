# Spec de Photo Map V2 — sommaire

Photo Map V2 : de l'app perso au réseau social de voyage. Cette spec suit l'app au fil des retours : chaque fonctionnalité, retour ou bug notable y a son entrée. Elle remplace l'ancien `V2_SPEC.md` (découpé le 2026-12-09 ; l'historique complet reste dans git).

> **Statut** : phases 1 à 5 et 7 livrées (les amis ont été remplacés par les abonnements) ; la messagerie privée (phase 6) n'a pas été faite. L'app évolue maintenant retour par retour. La spec est mise à jour à chaque retour, pas seulement au moment de planifier une nouvelle phase.

## Fichiers

| Fichier | Contenu |
|---|---|
| [00-fondations.md](00-fondations.md) | Contexte, décisions produit, phases 1 à 3, risques transverses, pistes mises de côté |
| [profil.md](profil.md) | Page profil (la sienne et celle des autres) : couverture, bio, statistiques, vitrine, top adresses, globe |
| [albums.md](albums.md) | Création, détail, notes, partage, couverture, sélection de photos, bibliothèque en étagères |
| [photos.md](photos.md) | Visualiseur, éditeur, EXIF et dates, tags, reconnaissance des personnes, vidéos, « Toutes mes photos » |
| [adresses.md](adresses.md) | Carnet d'adresses, carte des adresses, listes d'adresses, adresses de la communauté |
| [explorer.md](explorer.md) | Annuaire, fil d'actualité, exploration par thème, carte de la communauté |
| [social.md](social.md) | Abonnements, likes, commentaires, messagerie, visibilité « abonnés » |
| [notifications.md](notifications.md) | Cloche, panneau et écran de notifications, notifications sur le téléphone |
| [defi.md](defi.md) | Le jeu « Défi » quotidien |
| [planificateur.md](planificateur.md) | Plans de voyage, calendrier, recommandations |
| [compte.md](compte.md) | Connexion, inscription, paramètres, badges, suppression de compte, Premium |
| [admin.md](admin.md) | Board admin, gestion des comptes, page Finances |
| [landing.md](landing.md) | Page /bienvenue, contact, mentions légales |
| [interface.md](interface.md) | Navigation PC et mobile, chargement, pop-ups, logo, centre d'aide, installation de l'app |
| [technique.md](technique.md) | Stockage R2, originaux, quotas, fuseau horaire, sécurité de l'API, démarrage du serveur |
| [accessibilite.md](accessibilite.md) | Accessibilité : état des lieux, règles, chantier en cours |

## Ajouter une entrée

- Ajouter une section `## Titre (AAAA-MM-JJ)` **à la fin** du fichier du thème concerné ; chaque fichier reste dans l'ordre chronologique.
- Un sujet qui touche plusieurs thèmes va dans le fichier de la page où il se voit le plus ; ajouter au besoin une ligne de renvoi dans l'autre.
- Si un nouveau thème prend de l'ampleur, lui créer son fichier et l'ajouter au tableau ci-dessus.
