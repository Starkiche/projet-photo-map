# Bien utiliser Claude Code sans gaspiller de tokens

_Mis à jour le 2026-11-06._

## En bref

Une session par sujet, Sonnet par défaut, Opus pour les gros chantiers, et des demandes qui pointent les bons fichiers.

1. **`/clear` dès qu'un sujet est fini et validé.**
2. **Choisir le modèle selon la taille de la tâche** (`/model`).
3. **Nommer les fichiers ou les écrans concernés** dans la demande.

## Quand fermer la session

Chaque message renvoie tout l'historique de la conversation, fichiers lus compris : plus elle est longue, plus chaque message coûte cher.

| Situation | Commande | Effet |
| --- | --- | --- |
| Sujet fini et validé, ou changement de sujet | `/clear` | Repart de zéro ; la mémoire de Claude et V2_SPEC.md gardent les décisions |
| Même sujet, mais conversation déjà longue | `/compact` | Résume l'historique et garde le fil |
| Deux sujets différents | une session chacun | Le premier n'est pas payé pendant tout le second |

Exemple : une session comme celle des tags (des dizaines de fichiers lus, dont `VoyageConsultPage.vue`, ~2 000 lignes) se ferme dès que le sujet est validé.

## Quel modèle pour quelle tâche

Sonnet 5.5 par défaut ; on change de modèle avec `/model`.

| Modèle | Pour quoi | Exemples |
| --- | --- | --- |
| Opus 5.5 | Gros chantier sur plusieurs fichiers, conception, bug difficile | La refonte des tags (front + back), une « propal » |
| Sonnet 5.5 | Changement bien délimité | Retouche d'interface, petit bug, ajout dans un composant existant, retours après des tests |
| Haiku 5.5 | Tâche rapide et mécanique | Question simple, renommage, texte à corriger |

- **Bonne méthode :** concevoir avec Opus, puis repasser sur Sonnet pour les petits retours qui suivent.
- **Mode rapide (`/fast`) :** plus rapide, mais pas moins cher. À garder pour quand on attend la réponse.

## Écrire des demandes qui coûtent moins

La recherche dans le projet est souvent la plus grosse part du coût : plus la demande est précise, moins Claude fouille.

- **Donner les fichiers ou les écrans concernés :** « dans PhotoInfo.vue », « la barre de sélection de Mes photos ».
- **Regrouper ses retours** dans un seul message plutôt qu'un par message.
- **Décrire le résultat attendu :** « le bouton doit faire 36 px sur mobile » plutôt que « c'est pas terrible sur mobile ».

## Spécifique au projet Photo Map

Deux fichiers pèsent sur chaque session : V2_SPEC.md et AGENTS.md.

- **V2_SPEC.md (plus de 3 500 lignes)** est mis à jour à chaque retour. Claude n'y ajoute que de courtes entrées sans le relire en entier. Archiver les anciennes sections dans un `V2_SPEC_ARCHIVE.md` le garderait plus léger à relire.
- **AGENTS.md est relu à chaque session :** chaque ligne y est payée à chaque fois. Ne pas le faire grossir avec des détails propres à une seule fonctionnalité.
- **Suivre sa consommation :** `/cost` affiche ce qu'a consommé la session en cours.
