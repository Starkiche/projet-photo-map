import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import type { Application } from 'express'
import multer from 'multer'
import bcrypt from 'bcryptjs'
import { authRoutes } from './routes/auth.js'
import { invitesRoutes } from './routes/invites.js'
import { settingsRoutes } from './routes/settings.js'
import pool from './db.js'
import { addressesRoutes } from './routes/addresses.js'
import { addressListsRoutes } from './routes/addressLists.js'
import { voyagesRoutes } from './routes/voyages.js'
import { backfillChallengeSnapshots, purgeExpiredChallengePhotos } from './lib/challengePhotos.js'
import { runPremiumLifecycle, trimFeaturedPhotos } from './lib/plans.js'
import { sharedAlbumsRoutes } from './routes/sharedAlbums.js'
import { helpRoutes } from './routes/help.js'
import { photoEditRoutes } from './routes/photoEdit.js'
import { videoEditRoutes } from './routes/videoEdit.js'
import { adminResourcesRoutes } from './routes/adminResources.js'
import { seedHelpCenter } from './lib/helpSeed.js'
import { canViewAlbum } from './lib/sharedAlbums.js'
import { gridThumbUrlOf, queueGridThumbs, queueRowThumbs, rowThumbUrlOf } from './lib/gridThumbs.js'
import { canSeePhoto, photoViewerContext, refreshAlbumCover } from './lib/photoVisibility.js'
import { lieuxRoutes } from './routes/lieux.js'
import { paysRoutes } from './routes/pays.js'
import { PAYS_SEED } from './data/paysSeed.js'
import { statsRoutes } from './routes/stats.js'
import { analyticsRoutes } from './routes/analytics.js'
import { usersRoutes } from './routes/users.js'
import { libraryRoutes } from './routes/library.js'
import { googleAuthRoutes } from './routes/googleAuth.js'
import { likesRoutes } from './routes/likes.js'
import { commentsRoutes } from './routes/comments.js'
import { notificationsRoutes } from './routes/notifications.js'
import { pushRoutes } from './routes/push.js'
import { photoReportsRoutes } from './routes/photoReports.js'
import { photoStatsRoutes } from './routes/photoStats.js'
import { photoTagsRoutes } from './routes/photoTags.js'
import { facesRoutes } from './routes/faces.js'
import { geocodeRoutes } from './routes/geocode.js'
import { feedRoutes } from './routes/feed.js'
import { newPlanSlug, tripPlansRoutes } from './routes/tripPlans.js'
import { challengesRoutes } from './routes/challenges.js'
import { uploadLinksRoutes } from './routes/uploadLinks.js'
import { financeRoutes } from './routes/finance.js'
import { verifyToken, requireAdmin, optionalAuth } from './middleware/auth.js'
import { checkUsernameLimiter, emailFlowLimiter, loginAccountLimiter, loginIpLimiter, registerLimiter } from './middleware/rateLimits.js'
import { hideServerErrorDetails } from './middleware/serverErrors.js'
import helmet from 'helmet'
import type { AuthRequest } from './middleware/auth.js'
import { canMutate } from './lib/ownership.js'
import { seedAwards } from './lib/awards.js'
import { refreshStoredBytes } from './lib/storageUsage.js'
import { runDailyChallengeReminder } from './lib/challengeReminder.js'

const app: Application = express()
const PORT = process.env.PORT || 3001

// Derrière le proxy de Render : l'IP du visiteur est celle qu'il ajoute (limites de tentatives par IP,
// cf. middleware/rateLimits.ts) ; sans ça, tous les visiteurs auraient l'IP du proxy.
app.set('trust proxy', 1)
// En-têtes de sécurité (pas de « X-Powered-By: Express », nosniff, HSTS…). API seulement : les
// pages du site sont servies ailleurs. Images / fichiers lus depuis le site (autre origine) : CORP
// « cross-origin » pour ne pas les bloquer.
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
// Erreurs 500 : message technique journalisé, pas renvoyé au navigateur.
app.use(hideServerErrorDetails)

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 } // 100MB max
})

// Content-Disposition exposé : le frontend (autre origine) y lit le nom du fichier d'une photo
// téléchargée (GET /api/photos/:id/download).
// maxAge : le navigateur garde l'autorisation CORS (2 h au plus dans Chrome) au lieu de la redemander
// avant presque chaque appel.
app.use(cors({ exposedHeaders: ['Content-Disposition'], maxAge: 86400 }))
app.use(express.json({ limit: '50mb' }))
app.use(express.urlencoded({ limit: '50mb', extended: true }))

// ─── Auth ────────────────────────────────────────────────────────────────────
// Limites de tentatives : middleware/rateLimits.ts.
app.post('/api/auth/login', loginIpLimiter, loginAccountLimiter, authRoutes.login)
app.post('/api/auth/register', registerLimiter, authRoutes.register)
app.post('/api/auth/confirm-email', emailFlowLimiter, authRoutes.confirmEmail)
app.post('/api/auth/resend-confirmation', emailFlowLimiter, authRoutes.resendConfirmation)
app.post('/api/auth/forgot-password', emailFlowLimiter, authRoutes.forgotPassword)
app.post('/api/auth/reset-password', emailFlowLimiter, authRoutes.resetPassword)
app.get('/api/auth/check-username', checkUsernameLimiter, authRoutes.checkUsername)
// Connexion / inscription avec Google (routes/googleAuth.ts).
app.post('/api/auth/google', loginIpLimiter, googleAuthRoutes.login)
app.post('/api/auth/google/register', registerLimiter, googleAuthRoutes.register)
app.get('/api/auth/me', verifyToken, authRoutes.me)
app.patch('/api/auth/password', verifyToken, authRoutes.changePassword)

// ─── Invitations ─────────────────────────────────────────────────────────────
app.post('/api/invites', verifyToken, invitesRoutes.create)
app.get('/api/invites/:code', invitesRoutes.validate)

// ─── Utilisateurs ────────────────────────────────────────────────────────────
// Site réservé aux membres : tout le contenu (profils, albums, photos, adresses, interactions) exige une
// connexion. Restent ouverts : authentification / inscription, liens à jeton (envoi par QR code, aperçu
// de voyage, ZIP), liste des pays, photo du Défi (balise <img>, sans jeton possible) et santé du serveur.
app.get('/api/users', verifyToken, usersRoutes.list)
app.get('/api/users/me/account', verifyToken, usersRoutes.getMeAccount)
app.get('/api/users/me/storage', verifyToken, usersRoutes.getMeStorage)
app.get('/api/users/me/storage/albums', verifyToken, usersRoutes.getMeStorageAlbums)
app.get('/api/users/me/plan', verifyToken, usersRoutes.getMePlan)
app.post('/api/users/me/plan/cancel', verifyToken, usersRoutes.cancelMyPremium)
app.post('/api/users/me/plan/resume', verifyToken, usersRoutes.resumeMyPremium)
app.patch('/api/users/me', verifyToken, usersRoutes.updateMe)
app.delete('/api/users/me', verifyToken, usersRoutes.deleteMe)
app.patch('/api/users/me/avatar', verifyToken, upload.single('avatar'), usersRoutes.uploadAvatar)
app.delete('/api/users/me/avatar', verifyToken, usersRoutes.removeAvatar)
app.patch('/api/users/me/cover', verifyToken, upload.single('cover'), usersRoutes.uploadCover)
app.delete('/api/users/me/cover', verifyToken, usersRoutes.removeCover)
app.patch('/api/users/me/bio-photo', verifyToken, upload.single('bioPhoto'), usersRoutes.uploadBioPhoto)
app.delete('/api/users/me/bio-photo', verifyToken, usersRoutes.removeBioPhoto)
app.patch('/api/users/me/albums-cover', verifyToken, upload.single('albumsCover'), usersRoutes.uploadAlbumsCover)
app.delete('/api/users/me/albums-cover', verifyToken, usersRoutes.removeAlbumsCover)
app.put('/api/users/me/featured-photos/order', verifyToken, usersRoutes.reorderFeaturedPhotos)
// Rangement de la bibliothèque d'albums (étages, sections, étiquettes), cf. routes/library.ts.
app.put('/api/users/me/library', verifyToken, libraryRoutes.save)
app.get('/api/users/:username/library', verifyToken, libraryRoutes.get)
app.get('/api/users/me/stats', verifyToken, usersRoutes.meStats)
app.get('/api/users/:username', verifyToken, usersRoutes.getByUsername)
app.get('/api/users/:username/stats', verifyToken, usersRoutes.getStats)
app.get('/api/users/:username/overview', verifyToken, usersRoutes.getOverview)
app.post('/api/users/:username/follow', verifyToken, usersRoutes.follow)
app.delete('/api/users/:username/follow', verifyToken, usersRoutes.unfollow)
app.get('/api/users/:username/followers', verifyToken, usersRoutes.getFollowers)
app.get('/api/users/:username/following', verifyToken, usersRoutes.getFollowing)
app.post('/api/users/:username/follow-requests/respond', verifyToken, usersRoutes.respondFollowRequest)
app.delete('/api/users/:username/followers/:followerUsername', verifyToken, usersRoutes.removeFollower)

// ─── Notifications ───────────────────────────────────────────────────────────
app.get('/api/notifications', verifyToken, notificationsRoutes.list)
app.get('/api/notifications/unread-count', verifyToken, notificationsRoutes.unreadCount)
app.patch('/api/notifications/:id/read', verifyToken, notificationsRoutes.markRead)
app.patch('/api/notifications/read-all', verifyToken, notificationsRoutes.markAllRead)
app.delete('/api/notifications/:id', verifyToken, notificationsRoutes.remove)
app.get('/api/notifications/mutes', verifyToken, notificationsRoutes.listMutes)
app.put('/api/notifications/mutes/:username', verifyToken, notificationsRoutes.mute)
app.delete('/api/notifications/mutes/:username', verifyToken, notificationsRoutes.unmute)
app.delete('/api/notifications', verifyToken, notificationsRoutes.removeAll)
// Notifications sur le téléphone (lib/push.ts, routes/push.ts).
app.get('/api/push/config', verifyToken, pushRoutes.config)
app.post('/api/push/subscriptions', verifyToken, pushRoutes.subscribe)
app.delete('/api/push/subscriptions', pushRoutes.unsubscribe)
app.put('/api/push/prefs', verifyToken, pushRoutes.updatePrefs)

// ─── Likes ───────────────────────────────────────────────────────────────────
app.post('/api/likes', verifyToken, likesRoutes.create)
app.delete('/api/likes', verifyToken, likesRoutes.remove)
app.get('/api/likes/summary', verifyToken, likesRoutes.summary)
app.get('/api/likes/users', verifyToken, likesRoutes.listLikers)
app.get('/api/interactions/settings', verifyToken, likesRoutes.interactionSettings)
app.post('/api/likes/summary/batch', verifyToken, likesRoutes.summaryBatch)

// ─── Commentaires ────────────────────────────────────────────────────────────
app.post('/api/comments', verifyToken, commentsRoutes.create)
app.patch('/api/comments/:id', verifyToken, commentsRoutes.update)
app.delete('/api/comments/:id', verifyToken, commentsRoutes.remove)
app.get('/api/comments', verifyToken, commentsRoutes.list)

// ─── Adresses (lecture publique, écriture protégée) ──────────────────────────
app.get('/api/addresses', optionalAuth, addressesRoutes.getAll)
// Avant /:id, sinon « owners » serait pris pour un identifiant.
app.get('/api/addresses/owners', verifyToken, addressesRoutes.getOwners)
app.get('/api/addresses/:id', verifyToken, addressesRoutes.getById)
app.post('/api/addresses', verifyToken, upload.fields([{ name: 'mainPic', maxCount: 1 }, { name: 'additionalPics', maxCount: 20 }]), addressesRoutes.create)
app.put('/api/addresses/:id', verifyToken, upload.fields([{ name: 'newMainPic', maxCount: 1 }, { name: 'newAdditionalPics', maxCount: 20 }]), addressesRoutes.update)
app.delete('/api/addresses/:id', verifyToken, addressesRoutes.delete)
app.patch('/api/addresses/:id/top', verifyToken, addressesRoutes.toggleTopAddress)

// ─── Listes d'adresses communautaires (Explorer) ────────────────────────────────
app.post('/api/address-lists', verifyToken, addressListsRoutes.create)
app.get('/api/address-lists', verifyToken, addressListsRoutes.browse)
app.get('/api/address-lists/:id', verifyToken, addressListsRoutes.getById)
app.patch('/api/address-lists/:id', verifyToken, addressListsRoutes.update)
app.delete('/api/address-lists/:id', verifyToken, addressListsRoutes.remove)
app.get('/api/address-lists/:id/items', verifyToken, addressListsRoutes.listItems)
app.post('/api/address-lists/:id/items', verifyToken, addressListsRoutes.addItem)
app.delete('/api/address-lists/:id/items/:itemId', verifyToken, addressListsRoutes.removeItem)

// ─── Recherche de lieu (autocomplete "Ajouter une adresse", proxy Nominatim) ─────────────────
app.get('/api/geocode/search', verifyToken, geocodeRoutes.search)

// ─── Planificateur de voyage ("Planifier un voyage") ────────────────────────────
// Défi quotidien (routes/challenges.ts). La photo d'un round n'exige pas de session (balise <img>).
app.get('/api/challenges/month', verifyToken, challengesRoutes.month)
app.get('/api/challenges/today/my-photos', verifyToken, challengesRoutes.myTodayPhotos)
app.get('/api/challenges/leaderboard/month', verifyToken, challengesRoutes.monthLeaderboard)
app.get('/api/challenges/:date/results', verifyToken, challengesRoutes.results)
app.get('/api/admin/challenges/:date', requireAdmin, challengesRoutes.adminGet)
app.put('/api/admin/challenges/:date', requireAdmin, challengesRoutes.adminUpdate)
app.get('/api/challenges/:date', verifyToken, challengesRoutes.get)
app.post('/api/challenges/:date/answer', verifyToken, challengesRoutes.answer)
app.get('/api/challenges/:date/rounds/:round/photo', challengesRoutes.photo)

app.post('/api/trip-plans', verifyToken, tripPlansRoutes.create)
app.get('/api/trip-plans', verifyToken, tripPlansRoutes.browse)
app.get('/api/trip-plans/resolve/:key', verifyToken, tripPlansRoutes.resolve)
app.get('/api/trip-plans/:id', verifyToken, tripPlansRoutes.getById)
app.post('/api/trip-plans/:id/duplicate', verifyToken, tripPlansRoutes.duplicate)
app.post('/api/trip-plans/:id/invitation', verifyToken, tripPlansRoutes.respondInvitation)
app.post('/api/trip-plans/:id/leave', verifyToken, tripPlansRoutes.leave)
app.post('/api/trip-plans/:id/archive', verifyToken, tripPlansRoutes.archive)
app.post('/api/trip-plans/:id/public-link', verifyToken, tripPlansRoutes.createPublicLink)
app.delete('/api/trip-plans/:id/public-link', verifyToken, tripPlansRoutes.removePublicLink)
// Aperçu public d'un voyage (lien secret, sans compte).
app.get('/api/public/trip-plans/:token', tripPlansRoutes.getPublic)
app.patch('/api/trip-plans/:id', verifyToken, tripPlansRoutes.update)
app.delete('/api/trip-plans/:id', verifyToken, tripPlansRoutes.remove)
app.post('/api/trip-plans/:id/items', verifyToken, tripPlansRoutes.addItem)
app.patch('/api/trip-plans/:id/items/reorder', verifyToken, tripPlansRoutes.reorderItems)
app.patch('/api/trip-plans/:id/items/:itemId', verifyToken, tripPlansRoutes.updateItem)
app.delete('/api/trip-plans/:id/items/:itemId', verifyToken, tripPlansRoutes.removeItem)
app.get('/api/trip-plans/:id/items/:itemId/recommended', verifyToken, tripPlansRoutes.recommendedPlaces)
app.post('/api/trip-plans/:id/items/:itemId/places', verifyToken, tripPlansRoutes.addPlace)
app.patch('/api/trip-plans/:id/items/:itemId/places/reorder', verifyToken, tripPlansRoutes.reorderPlaces)
app.patch('/api/trip-plans/:id/items/:itemId/agenda-order', verifyToken, tripPlansRoutes.reorderAgenda)
app.patch('/api/trip-plans/:id/places/:placeId', verifyToken, tripPlansRoutes.updatePlace)
app.post('/api/trip-plans/:id/places/:placeId/join', verifyToken, tripPlansRoutes.joinPlace)
app.delete('/api/trip-plans/:id/places/:placeId', verifyToken, tripPlansRoutes.removePlace)
app.post('/api/trip-plans/:id/items/:itemId/tickets', verifyToken, tripPlansRoutes.addTicket)
app.patch('/api/trip-plans/:id/items/:itemId/tickets/reorder', verifyToken, tripPlansRoutes.reorderTickets)
app.patch('/api/trip-plans/:id/tickets/:ticketId', verifyToken, tripPlansRoutes.updateTicket)
app.post('/api/trip-plans/:id/tickets/:ticketId/join', verifyToken, tripPlansRoutes.joinTicket)
app.delete('/api/trip-plans/:id/tickets/:ticketId', verifyToken, tripPlansRoutes.removeTicket)
app.post('/api/trip-plans/:id/tickets/:ticketId/files', verifyToken, upload.single('file'), tripPlansRoutes.uploadTicketFile)
app.post('/api/trip-plans/:id/places/:placeId/files', verifyToken, upload.single('file'), tripPlansRoutes.uploadPlaceFile)
app.get('/api/trip-plans/:id/places/:placeId/files/:fileId', verifyToken, tripPlansRoutes.getPlaceFile)
app.patch('/api/trip-plans/:id/places/:placeId/files/:fileId', verifyToken, tripPlansRoutes.updatePlaceFile)
app.delete('/api/trip-plans/:id/places/:placeId/files/:fileId', verifyToken, tripPlansRoutes.removePlaceFile)
app.post('/api/trip-plans/:id/items/:itemId/day-notes', verifyToken, tripPlansRoutes.addDayNote)
app.post('/api/trip-plans/:id/items/:itemId/stays', verifyToken, tripPlansRoutes.addStay)
app.patch('/api/trip-plans/:id/stays/:stayId', verifyToken, tripPlansRoutes.updateStay)
app.delete('/api/trip-plans/:id/stays/:stayId', verifyToken, tripPlansRoutes.removeStay)
app.post('/api/trip-plans/:id/stays/:stayId/join', verifyToken, tripPlansRoutes.joinStay)
app.post('/api/trip-plans/:id/stays/:stayId/files', verifyToken, upload.single('file'), tripPlansRoutes.uploadStayFile)
app.get('/api/trip-plans/:id/stays/:stayId/files/:fileId', verifyToken, tripPlansRoutes.getStayFile)
app.patch('/api/trip-plans/:id/stays/:stayId/files/:fileId', verifyToken, tripPlansRoutes.updateStayFile)
app.delete('/api/trip-plans/:id/stays/:stayId/files/:fileId', verifyToken, tripPlansRoutes.removeStayFile)
app.patch('/api/trip-plans/:id/day-notes/:noteId', verifyToken, tripPlansRoutes.updateDayNote)
app.delete('/api/trip-plans/:id/day-notes/:noteId', verifyToken, tripPlansRoutes.removeDayNote)
app.get('/api/trip-plans/:id/tickets/:ticketId/files/:fileId', verifyToken, tripPlansRoutes.getTicketFile)
app.patch('/api/trip-plans/:id/tickets/:ticketId/files/:fileId', verifyToken, tripPlansRoutes.updateTicketFile)
app.delete('/api/trip-plans/:id/tickets/:ticketId/files/:fileId', verifyToken, tripPlansRoutes.removeTicketFile)
app.post('/api/trip-plans/:id/participants', verifyToken, tripPlansRoutes.addParticipant)
app.patch('/api/trip-plans/:id/participants/:participantId', verifyToken, tripPlansRoutes.renameParticipant)
app.delete('/api/trip-plans/:id/participants/:participantId', verifyToken, tripPlansRoutes.removeParticipant)
app.patch('/api/trip-plans/:id/participants/:participantId/link', verifyToken, tripPlansRoutes.linkParticipant)

// ─── Voyages (lecture publique, écriture protégée) ───────────────────────────
app.get('/api/voyages', verifyToken, voyagesRoutes.getAllVoyagesFromDataVoyages)
// Exception à la règle « réservé aux membres » : un album public s'ouvre avec son lien de partage,
// sans compte. Les deux routes de lecture de l'album n'exigent donc pas de connexion ; elles ne
// servent à un visiteur que les albums publics, et seulement leurs photos publiques (canViewAlbum,
// canSeePhoto).
app.get('/api/voyages/by-folder/:folder', optionalAuth, voyagesRoutes.getVoyageByFolderFromDataVoyages)
app.get('/api/voyages/:id', verifyToken, voyagesRoutes.getVoyageByIdFromDataVoyages)
app.post('/api/voyages/create', verifyToken, upload.array('photos', 100), voyagesRoutes.createVoyage)
app.post('/api/voyages/photos', verifyToken, upload.array('photos', 100), voyagesRoutes.uploadPhotosAndGenerateDataPhotosJson)
app.delete('/api/voyages/:id/notes', verifyToken, voyagesRoutes.deleteVoyageNotes)
app.patch('/api/voyages/:id/notes', verifyToken, voyagesRoutes.updateVoyageNotes)
app.patch('/api/voyages/:id/hidden-from-feed', verifyToken, voyagesRoutes.setVoyageHiddenFromFeed)
// Tri des photos de l'album, choisi par son créateur pour tous les visiteurs.
app.patch('/api/voyages/:id/photo-sort', verifyToken, voyagesRoutes.setVoyagePhotoSort)
app.put('/api/voyages/:id', verifyToken, voyagesRoutes.modifyVoyageInDataVoyages)
app.post('/api/voyages/:id/duplicate', verifyToken, voyagesRoutes.duplicateVoyage)
// Albums partagés : membres, invitations, notes par auteur.
app.get('/api/voyages/:id/members', optionalAuth, sharedAlbumsRoutes.listMembers)
app.post('/api/voyages/:id/members', verifyToken, sharedAlbumsRoutes.invite)
app.post('/api/voyages/:id/members/respond', verifyToken, sharedAlbumsRoutes.respond)
app.delete('/api/voyages/:id/members/:username', verifyToken, sharedAlbumsRoutes.removeMember)
app.get('/api/voyages/:id/member-notes', optionalAuth, sharedAlbumsRoutes.listMemberNotes)
app.put('/api/voyages/:id/member-notes/:day', verifyToken, sharedAlbumsRoutes.saveMemberNote)
app.delete('/api/voyages/:id/member-notes/:day/:username', verifyToken, sharedAlbumsRoutes.deleteMemberNote)
app.delete('/api/voyages/:id', verifyToken, voyagesRoutes.deleteVoyage)

// ─── Photos ──────────────────────────────────────────────────────────────────
app.get('/api/photos/all', verifyToken, voyagesRoutes.loadPhotosFromAllFolders)
// Page « Toutes mes photos » : liste légère (id + date) de toutes ses photos, puis détail des photos affichées.
app.get('/api/photos/me/index', verifyToken, voyagesRoutes.getMyPhotosIndex)
app.get('/api/photos/me', verifyToken, voyagesRoutes.getMyPhotosByIds)
app.get('/api/photos/popular-tags', verifyToken, voyagesRoutes.getPopularPhotoTags)
// Tags de ses propres photos : liste avec nombre de photos, suggestions de saisie, ajout / retrait en
// lot, renommage et suppression sur toute la photothèque (routes/photoTags.ts).
app.get('/api/photos/me/tags', verifyToken, photoTagsRoutes.listMine)
app.get('/api/photos/me/tag-suggestions', verifyToken, photoTagsRoutes.suggestions)
app.post('/api/photos/me/tags/bulk', verifyToken, photoTagsRoutes.bulk)
app.put('/api/photos/me/tags/rename', verifyToken, photoTagsRoutes.rename)
app.delete('/api/photos/me/tags', verifyToken, photoTagsRoutes.remove)
// Reconnaissance des personnes sur ses photos (routes/faces.ts) : tout est privé, limité au compte connecté.
app.get('/api/faces/status', verifyToken, facesRoutes.status)
app.put('/api/faces/settings', verifyToken, facesRoutes.settings)
app.get('/api/faces/pending', verifyToken, facesRoutes.pending)
app.post('/api/faces/scan', verifyToken, facesRoutes.scan)
app.get('/api/faces/image/:photoId', verifyToken, facesRoutes.image)
app.get('/api/faces/photos/:photoId', verifyToken, facesRoutes.photoFaces)
app.post('/api/faces/update', verifyToken, facesRoutes.update)
app.get('/api/faces/review', verifyToken, facesRoutes.review)
app.get('/api/faces/people', verifyToken, facesRoutes.people)
app.put('/api/faces/people/:id', verifyToken, facesRoutes.renamePerson)
app.delete('/api/faces/people/:id', verifyToken, facesRoutes.deletePerson)
app.get('/api/photos/by-tag', verifyToken, feedRoutes.getByTag)
app.get('/api/photos/community-points', verifyToken, feedRoutes.getCommunityPhotoPoints)
app.get('/api/photos/:id/download', verifyToken, voyagesRoutes.downloadPhoto)
// Original d'une photo : lien de téléchargement direct (R2), ou { url: null } sans original.
app.get('/api/photos/:id/download-link', verifyToken, voyagesRoutes.photoDownloadLink)
// Signalement d'une photo par un utilisateur, traité depuis le board admin, cf. routes/photoReports.ts.
app.post('/api/photos/:id/report', verifyToken, photoReportsRoutes.create)
// Vue d'une photo (une par personne et par jour, hors propriétaire) ; renvoie vues + téléchargements.
app.post('/api/photos/:id/views', verifyToken, photoStatsRoutes.recordView)
// Photos publiques partageant le plus de tags avec celle-ci (visualiseur « découverte »).
app.get('/api/photos/:id/similar', verifyToken, feedRoutes.getSimilar)
// Retouche d'une photo (éditeur du site), cf. routes/photoEdit.ts.
app.get('/api/photos/:id/edit', verifyToken, photoEditRoutes.getEdit)
app.get('/api/photos/:id/edit/source', verifyToken, photoEditRoutes.getSource)
app.put('/api/photos/:id/edit', verifyToken, upload.single('image'), photoEditRoutes.saveEdit)
app.delete('/api/photos/:id/edit', verifyToken, photoEditRoutes.revertEdit)
// Retouche d'une vidéo (découpe, recadrage, réglages, filtres, son coupé), cf. routes/videoEdit.ts.
app.get('/api/photos/:id/video-edit', verifyToken, videoEditRoutes.getEdit)
app.get('/api/photos/:id/video-edit/source', verifyToken, videoEditRoutes.getSource)
app.put('/api/photos/:id/video-edit', verifyToken, upload.fields([{ name: 'video', maxCount: 1 }, { name: 'poster', maxCount: 1 }]), videoEditRoutes.saveEdit)
app.post('/api/photos/:id/video-edit/revert', verifyToken, upload.fields([{ name: 'poster', maxCount: 1 }]), videoEditRoutes.revertEdit)
// ZIP de toutes les photos d'un album (propriétaire) : jeton court demandé avec la session, puis
// téléchargement par simple navigation avec ce jeton dans l'URL (pas d'en-tête Authorization).
// Originaux d'un album (liens de téléchargement directs) : ZIP construit par le navigateur.
app.get('/api/voyages/:folder/originals', verifyToken, voyagesRoutes.albumOriginals)
// Sans connexion pour un album public (lien de partage), cf. /api/voyages/by-folder/:folder.
app.get('/api/photos/:folder', optionalAuth, async (req: AuthRequest, res) => {
  const { folder } = req.params
  try {
    interface PhotoRow { id: number; voyage_folder: string; photo_id: number; title: string; url: string; thumb: string; full: string; type: string; latitude: number; longitude: number; size: number; date: string; publicId: string | null; isDisplayedOnHomePage: boolean; isMain: boolean; cameraModel: string; largeurPX: number; longueurPX: number; sizeLevel: number | null; linked_address_id: number | null; user_id: number | null; visibility: string; tags: string[]; videoUrl: string | null; duration: number | null; grid_thumb_key: string | null; grid_thumb_src: string | null; row_thumb_key: string | null; row_thumb_src: string | null }
    // Visibilité vérifiée sur l'album lui-même (album partagé : membres et abonnés des membres
    // compris), y compris pour un album encore vide.
    const { rows: voyageRows } = await pool.query<{ id: number; folder: string; user_id: number | null; visibility: string; is_shared: boolean }>(
      'SELECT id, folder, user_id, visibility, is_shared FROM voyages WHERE folder = $1',
      [folder]
    )
    if (!voyageRows[0] || !(await canViewAlbum(voyageRows[0], req))) {
      return res.status(404).json({ error: `Photos not found for folder: ${folder}` })
    }
    const { rows: allRows } = await pool.query<PhotoRow>(
      'SELECT * FROM photos WHERE voyage_folder = $1 ORDER BY "displayOrder" ASC, id ASC', [folder]
    )
    // Visibilité photo par photo : seulement celles que ce visiteur peut voir (cf. lib/photoVisibility.ts)
    const viewerContext = await photoViewerContext(req, voyageRows[0])
    const rows = allRows.filter((r) => canSeePhoto(r, viewerContext))
    // Album partagé : auteur de chaque photo (avatar dans la grille, « Ajoutée par » dans la visionneuse).
    const authors = new Map<number, { username: string; displayName?: string; avatarUrl?: string }>()
    if (voyageRows[0].is_shared && rows.length) {
      const ids = [...new Set(rows.map((r) => r.user_id).filter((id): id is number => id !== null))]
      const { rows: userRows } = await pool.query<{ id: number; username: string; display_name: string | null; avatar_url: string | null }>(
        'SELECT id, username, display_name, avatar_url FROM users WHERE id = ANY($1::int[])',
        [ids]
      )
      for (const u of userRows) {
        authors.set(u.id, { username: u.username, ...(u.display_name && { displayName: u.display_name }), ...(u.avatar_url && { avatarUrl: u.avatar_url }) })
      }
    }
    // Miniatures manquantes (carrées, et de rangée pour la grille PC) : générées en arrière-plan, prêtes au prochain affichage.
    queueGridThumbs(rows)
    queueRowThumbs(rows)
    res.json(rows.map((r) => ({
      ...(gridThumbUrlOf(r) && { gridThumb: gridThumbUrlOf(r) }),
      ...(rowThumbUrlOf(r) && { rowThumb: rowThumbUrlOf(r) }),
      ...(r.user_id !== null && authors.has(r.user_id) && { addedBy: authors.get(r.user_id) }),
      id: r.photo_id, dbId: r.id, title: r.title, url: r.url ?? '', thumb: r.thumb, full: r.full, type: r.type,
      latitude: r.latitude, longitude: r.longitude, size: r.size, date: r.date,
      publicId: r.publicId ?? undefined,
      isDisplayedOnHomePage: r.isDisplayedOnHomePage, isMain: r.isMain,
      cameraModel: r.cameraModel, largeurPX: r.largeurPX, longueurPX: r.longueurPX,
      sizeLevel: r.sizeLevel ?? undefined,
      linked_address_id: r.linked_address_id ?? undefined,
      visibility: r.visibility,
      // Visibilité de l'album : contraint les choix possibles pour la photo (cf. lib/photoVisibility.ts)
      albumVisibility: voyageRows[0]!.visibility,
      // Album partagé : photos toujours publiques, visibilité non modifiable
      ...(voyageRows[0]!.is_shared && { albumShared: true }),
      tags: r.tags ?? [],
      ...(r.type === 'video' && r.videoUrl && { videoUrl: r.videoUrl, duration: r.duration ?? undefined })
    })))
  } catch (error) {
    res.status(500).json({ error: 'Failed to load photos', details: error instanceof Error ? error.message : 'Unknown error' })
  }
})
app.put('/api/voyages/:voyageId/photos/add', verifyToken, upload.array('photos', 100), voyagesRoutes.addPhotosToVoyage)
// Envoi direct navigateur → R2 : liens d'envoi signés, puis enregistrement des photos arrivées.
app.post('/api/voyages/:voyageId/photos/direct-upload', verifyToken, voyagesRoutes.directUploadUrls)
app.post('/api/voyages/:voyageId/photos/direct-upload/register', verifyToken, voyagesRoutes.directUploadRegister)
app.put('/api/voyages/:voyageId/videos', verifyToken, upload.fields([{ name: 'video', maxCount: 1 }, { name: 'poster', maxCount: 1 }]), voyagesRoutes.addVideoToVoyage)
// Envoi depuis un téléphone via QR code (routes/uploadLinks.ts) : lien signé à durée limitée, sans session
// sur le téléphone ; le jeton est vérifié AVANT la réception des fichiers.
app.post('/api/voyages/:voyageId/upload-link', verifyToken, uploadLinksRoutes.create)
app.get('/api/upload-links/:token', uploadLinksRoutes.info)
app.put('/api/upload-links/:token/photos', uploadLinksRoutes.authorizeUpload, upload.array('photos', 100), voyagesRoutes.addPhotosToVoyage)
// Vidéo préparée sur le téléphone (720p), même route que depuis l'album.
app.put('/api/upload-links/:token/videos', uploadLinksRoutes.authorizeUpload, upload.fields([{ name: 'video', maxCount: 1 }, { name: 'poster', maxCount: 1 }]), voyagesRoutes.addVideoToVoyage)
app.patch('/api/voyages/:folder/photos/:photoId/meta', verifyToken, voyagesRoutes.modifyPhotoMeta)
app.put('/api/voyages/:folder/photos/order', verifyToken, voyagesRoutes.reorderPhotos)
// Visibilité photo par photo (public / abonnés / privé), une ou plusieurs photos d'un album.
app.put('/api/voyages/:folder/photos/visibility', verifyToken, voyagesRoutes.setPhotosVisibility)
// Date d'une ou plusieurs photos d'un album (sélection multiple : photos reçues sans date).
app.put('/api/voyages/:folder/photos/date', verifyToken, voyagesRoutes.setPhotosDate)
// Déplacer / copier des photos vers un autre album du même propriétaire.
app.post('/api/voyages/:folder/photos/transfer', verifyToken, voyagesRoutes.transferPhotos)
app.patch('/api/voyages/:folder/photos/:photoId/links', verifyToken, async (req: AuthRequest, res) => {
  const { folder, photoId } = req.params
  const { linked_address_id } = req.body
  try {
    const { rows } = await pool.query<{ id: number; user_id: number | null }>(
      'SELECT id, user_id FROM photos WHERE voyage_folder = $1 AND photo_id = $2', [folder, Number(photoId)]
    )
    if (!rows[0]) return res.status(404).json({ error: 'Photo not found' })
    if (!canMutate(rows[0], req)) return res.status(403).json({ error: 'Not allowed to modify this photo' })
    await pool.query(
      'UPDATE photos SET linked_address_id = $1 WHERE voyage_folder = $2 AND photo_id = $3',
      [linked_address_id ?? null, folder, Number(photoId)]
    )
    res.json({ success: true })
  } catch (error) {
    res.status(500).json({ error: 'Failed to update links', details: error instanceof Error ? error.message : 'Unknown error' })
  }
})
app.delete('/api/voyages/:folder/photos/:photoId', verifyToken, voyagesRoutes.deletePhotoFromVoyage)

// ─── Fil d'actualité (page Explorer) ──────────────────────────────────────────
app.get('/api/feed', verifyToken, feedRoutes.getFeed)

// ─── Pays (table de référence en lecture seule) ───────────────────────────────
app.get('/api/pays', paysRoutes.getAll)

// ─── Lieux (lecture publique, écriture protégée) ─────────────────────────────
app.get('/api/lieux', verifyToken, lieuxRoutes.getAll)
app.get('/api/lieux/:nom', verifyToken, lieuxRoutes.getByNom)
app.post('/api/lieux', verifyToken, upload.fields([{ name: 'mainPic', maxCount: 1 }, { name: 'additionalPics', maxCount: 20 }]), lieuxRoutes.create)
app.put('/api/lieux/:id', verifyToken, upload.fields([{ name: 'newMainPic', maxCount: 1 }, { name: 'newAdditionalPics', maxCount: 20 }]), lieuxRoutes.update)
app.delete('/api/lieux/:id', verifyToken, lieuxRoutes.delete)

// ─── Stats (admin) + Analytics (public) ──────────────────────────────────────
app.get('/api/stats', requireAdmin, statsRoutes.getStats)
// Page admin « Ressources & limites » : usage des plans gratuits (R2, Neon, Render, Resend…).
app.get('/api/admin/resources', requireAdmin, adminResourcesRoutes.get)
app.post('/api/analytics/visit', analyticsRoutes.trackVisit)

// ─── Health check ────────────────────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({ status: 'ok' })
})

// ─── Admin notes ─────────────────────────────────────────────────────────────

// ─── Inscriptions (interrupteur admin) ────────────────────────────────────────
app.get('/api/settings/registrations-enabled', settingsRoutes.getRegistrationsEnabled)
app.put('/api/admin/registrations-enabled', requireAdmin, settingsRoutes.putRegistrationsEnabled)
app.get('/api/admin/registrations-approval', requireAdmin, settingsRoutes.getRegistrationsApproval)
app.put('/api/admin/registrations-approval', requireAdmin, settingsRoutes.putRegistrationsApproval)
app.get('/api/admin/registration-requests', requireAdmin, authRoutes.adminListRegistrationRequests)
app.post('/api/admin/registration-requests/:id/approve', requireAdmin, authRoutes.adminApproveRegistrationRequest)
app.delete('/api/admin/registration-requests/:id', requireAdmin, authRoutes.adminRejectRegistrationRequest)

// ─── Centre d'aide ───────────────────────────────────────────────────────────────────────────
// Centre d'aide (/aide) : lecture pour les utilisateurs connectés, gestion par les admins.
app.get('/api/help', verifyToken, helpRoutes.list)
app.get('/api/help/search', verifyToken, helpRoutes.search)
app.get('/api/help/topics/:slug', verifyToken, helpRoutes.get)
app.post('/api/admin/help/categories', requireAdmin, helpRoutes.createCategory)
app.put('/api/admin/help/categories-order', requireAdmin, helpRoutes.reorderCategories)
app.put('/api/admin/help/categories/:id', requireAdmin, helpRoutes.updateCategory)
app.delete('/api/admin/help/categories/:id', requireAdmin, helpRoutes.deleteCategory)
app.post('/api/admin/help/topics', requireAdmin, helpRoutes.createTopic)
app.put('/api/admin/help/topics-order', requireAdmin, helpRoutes.reorderTopics)
app.put('/api/admin/help/topics/:id', requireAdmin, helpRoutes.updateTopic)
app.delete('/api/admin/help/topics/:id', requireAdmin, helpRoutes.deleteTopic)
app.post('/api/admin/help/image', requireAdmin, upload.single('image'), helpRoutes.uploadImage)

// ─── Gestion des comptes (board admin) ────────────────────────────────────────
app.get('/api/admin/users', requireAdmin, usersRoutes.adminListUsers)
app.delete('/api/admin/users/:username', requireAdmin, usersRoutes.adminDeleteUser)
app.put('/api/admin/users/:username/plan', requireAdmin, usersRoutes.adminSetPlan)
app.post('/api/admin/users/:username/message', requireAdmin, usersRoutes.adminSendMessage)
// Photos signalées : classer sans suite, ou supprimer la photo (son propriétaire est notifié).
app.get('/api/admin/photo-reports', requireAdmin, photoReportsRoutes.adminList)
app.delete('/api/admin/photo-reports/:photoId', requireAdmin, photoReportsRoutes.adminDismiss)
app.delete('/api/admin/photo-reports/:photoId/photo', requireAdmin, photoReportsRoutes.adminDeletePhoto)

// ─── Finances perso (relevés bancaires, admin uniquement) ─────────────────────
app.get('/api/admin/finance/transactions', requireAdmin, financeRoutes.listTransactions)
app.post('/api/admin/finance/transactions', requireAdmin, financeRoutes.createTransaction)
app.post('/api/admin/finance/transactions/import', requireAdmin, financeRoutes.importTransactions)
app.post('/api/admin/finance/transactions/restore', requireAdmin, financeRoutes.restoreTransaction)
app.post('/api/admin/finance/transactions/delete-many', requireAdmin, financeRoutes.deleteTransactions)
app.post('/api/admin/finance/sections/restore', requireAdmin, financeRoutes.restoreSection)
app.post('/api/admin/finance/groups/restore', requireAdmin, financeRoutes.restoreGroup)
app.patch('/api/admin/finance/transactions/:id', requireAdmin, financeRoutes.updateTransaction)
app.delete('/api/admin/finance/transactions/:id', requireAdmin, financeRoutes.deleteTransaction)
app.get('/api/admin/finance/sections', requireAdmin, financeRoutes.listSections)
app.post('/api/admin/finance/sections', requireAdmin, financeRoutes.createSection)
app.patch('/api/admin/finance/sections/:id', requireAdmin, financeRoutes.updateSection)
app.delete('/api/admin/finance/sections/:id', requireAdmin, financeRoutes.deleteSection)
app.put('/api/admin/finance/layout', requireAdmin, financeRoutes.saveLayout)
app.get('/api/admin/finance/notes', requireAdmin, financeRoutes.listNotes)
app.put('/api/admin/finance/notes/:month', requireAdmin, financeRoutes.saveNote)
app.get('/api/admin/finance/aliases', requireAdmin, financeRoutes.listAliases)
app.post('/api/admin/finance/aliases', requireAdmin, financeRoutes.createAlias)
app.patch('/api/admin/finance/aliases/:id', requireAdmin, financeRoutes.updateAlias)
app.delete('/api/admin/finance/aliases/:id', requireAdmin, financeRoutes.deleteAlias)
app.post('/api/admin/finance/months/copy', requireAdmin, financeRoutes.copyMonth)
app.get('/api/admin/finance/groups', requireAdmin, financeRoutes.listGroups)
app.post('/api/admin/finance/groups', requireAdmin, financeRoutes.createGroup)
app.patch('/api/admin/finance/groups/:id', requireAdmin, financeRoutes.updateGroup)
app.delete('/api/admin/finance/groups/:id', requireAdmin, financeRoutes.deleteGroup)

async function initDb() {
  await pool.query(`CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL DEFAULT ''
  )`)
  await pool.query(`CREATE TABLE IF NOT EXISTS page_views (
    id SERIAL PRIMARY KEY,
    path TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`)
  await pool.query(`ALTER TABLE page_views ADD COLUMN IF NOT EXISTS country VARCHAR(100)`)
  await pool.query(`ALTER TABLE page_views ADD COLUMN IF NOT EXISTS city VARCHAR(100)`)

  await pool.query(`CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE,
    password_hash TEXT NOT NULL,
    display_name TEXT,
    avatar_url TEXT,
    cover_url TEXT,
    bio TEXT,
    is_admin BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`)
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS cover_url TEXT`)
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS interests TEXT NOT NULL DEFAULT '[]'`)
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS bio_photo_url TEXT`)
  // Numéro de session (middleware/auth.ts) : augmenté au changement de mot de passe, il invalide tous
  // les jetons déjà émis pour le compte.
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0`)
  // Connexion avec Google (routes/googleAuth.ts) : identifiant Google du compte (`sub`), et plus de mot
  // de passe obligatoire (compte créé avec Google, sans mot de passe tant qu'il n'en crée pas un).
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id TEXT`)
  await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_id ON users(google_id)`)
  await pool.query(`ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL`)
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS albums_cover_url TEXT`)
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS is_private BOOLEAN NOT NULL DEFAULT FALSE`)
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS first_name TEXT`)
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS last_name TEXT`)
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS birth_date DATE`)
  // Mot de passe oublié : token à usage unique + expiration courte (1h, plus sensible qu'un lien
  // de confirmation d'inscription) et horodatage d'envoi pour le cooldown anti-spam (voir
  // routes/auth.ts, forgotPassword/resetPassword) — même pattern que pending_registrations.
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_token TEXT`)
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_token_expires_at TIMESTAMP`)
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_token_sent_at TIMESTAMP`)
  // Dernière activité (board admin) : mise à jour à la connexion et à chaque ouverture de l'appli
  // avec une session déjà active (GET /api/auth/me, appelé au démarrage par authStore.restoreUser).
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ`)
  // Dernière ouverture depuis l'app installée sur l'écran d'accueil (GET /api/auth/me?app=1),
  // affichée dans le board admin. NULL = jamais ouverte en app (ou avant ce suivi, 2026-11-21).
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS app_opened_at TIMESTAMPTZ`)
  // Fichier d'origine de chaque photo (taille en octets) et version retouchée pleine résolution
  // (lib/photoSource.ts). NULL pour les photos envoyées avant leur conservation.
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS source_key TEXT`)
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS source_size BIGINT`)
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS source_mime TEXT`)
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS source_name TEXT`)
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS edited_key TEXT`)
  // Miniature carrée de la page « Toutes mes photos » et url dont elle est tirée (lib/gridThumbs.ts).
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS grid_thumb_key TEXT`)
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS grid_thumb_src TEXT`)
  // Miniature aux proportions d'origine, grille d'un album sur PC (lib/gridThumbs.ts).
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS row_thumb_key TEXT`)
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS row_thumb_src TEXT`)
  // Miniatures des photos d'adresses : url de la photo → url de la miniature (lib/addressThumbs.ts).
  await pool.query(`ALTER TABLE addresses ADD COLUMN IF NOT EXISTS pic_thumbs JSONB NOT NULL DEFAULT '{}'`)
  // Page « Toutes mes photos » : toutes les photos d'un compte, par date.
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_photos_user_date ON photos (user_id, date)`)
  // Place réellement occupée sur R2 (octets), recalculée par lib/storageUsage.ts.
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS r2_bytes BIGINT`)
  await pool.query(`ALTER TABLE addresses ADD COLUMN IF NOT EXISTS r2_bytes BIGINT`)
  await pool.query(`ALTER TABLE voyages ADD COLUMN IF NOT EXISTS tags TEXT NOT NULL DEFAULT '[]'`)
  // Fonctionnalité "participants" retirée de l'app — colonne devenue inutile.
  await pool.query(`ALTER TABLE voyages DROP COLUMN IF EXISTS participants`)
  // Distinction "voyage" vs "évènement" retirée — ce ne sont plus que des albums.
  await pool.query(`ALTER TABLE voyages DROP COLUMN IF EXISTS type`)
  // Notion d'heure de prise de vue retirée de l'app (seule la date est conservée).
  await pool.query(`ALTER TABLE photos DROP COLUMN IF EXISTS time`)
  // Stats EXIF étendues (page profil) — nullables sans DEFAULT pour distinguer "EXIF absent" de
  // "valeur 0" dans les agrégations. Ne seront peuplées que pour les photos uploadées à partir de
  // ce déploiement : les fichiers déjà stockés sont ré-encodés en webp par sharp, qui ne conserve
  // pas l'EXIF d'origine — aucun backfill possible sur l'historique existant.
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS "iso" INTEGER`)
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS "aperture" DOUBLE PRECISION`)
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS "shutterSpeed" DOUBLE PRECISION`)
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS "focalLength" DOUBLE PRECISION`)
  // Ordre d'affichage des photos d'un album, modifiable par son propriétaire (voir
  // PUT /api/voyages/:folder/photos/order). Défaut 0 pour toutes les photos existantes : le tri
  // `ORDER BY "displayOrder", id` retombe alors sur l'ordre actuel (par id), aucun backfill requis.
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS "displayOrder" INTEGER NOT NULL DEFAULT 0`)
  // Même principe que "displayOrder" ci-dessus, mais pour la grille "photos à la une" du profil
  // (voir PUT /api/users/me/featured-photos/order) — une colonne dédiée, pas "displayOrder", car
  // cette grille mélange des photos de plusieurs albums différents : réordonner "displayOrder"
  // changerait aussi, par effet de bord, l'ordre de la photo dans son album d'origine.
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS "featuredOrder" INTEGER NOT NULL DEFAULT 0`)
  // Fonctionnalité "Associer à un lieu" sur une photo abandonnée — la table `lieux` et son propre
  // CRUD (routes/lieux.ts) restent inchangés, c'est une entité indépendante ; seul ce lien depuis
  // une photo disparaît.
  await pool.query(`ALTER TABLE photos DROP COLUMN IF EXISTS linked_lieu_id`)
  // Fil d'actualité (page Explorer) : horodatage de création des albums et d'ajout aux "photos à
  // la une", nécessaires pour trier par récence — ni `startDate`/`endDate` (dates du voyage lui-
  // même, choisies librement) ni `date` d'une photo (EXIF/manuelle) ne reflètent quand l'action a
  // réellement eu lieu. Défaut `NOW()` pour les lignes existantes : au premier déploiement, tous
  // les anciens albums apparaîtront avec la même date de création — `ORDER BY created_at DESC, id
  // DESC` les départage alors par id, ordre stable et raisonnable, sans backfill approximatif.
  await pool.query(`ALTER TABLE voyages ADD COLUMN IF NOT EXISTS created_at TIMESTAMP NOT NULL DEFAULT NOW()`)
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS "displayedOnHomePageAt" TIMESTAMP`)
  // Tags libres d'une photo — obligatoires dès qu'une photo est mise "à la une" (voir
  // modifyPhotoMeta), et depuis la recherche par thème sur Explorer, réglables sur n'importe quelle
  // photo. Colonne `jsonb` native (pas `voyages.tags`, resté en texte JSON) + index GIN ci-dessous :
  // la recherche par thème fait un containment (`tags @> [...]`) sur potentiellement toute la
  // table, pas juste les photos à la une comme avant — sans index ça deviendrait un des postes de
  // coût Neon les plus lourds à mesure que la photothèque grossit (cf. l'audit de coûts mené plus
  // tôt : `/api/photos/all` et la requête d'adresses liées avaient le même profil de risque).
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS tags TEXT NOT NULL DEFAULT '[]'`)
  await pool.query(`
    DO $$
    BEGIN
      IF (SELECT data_type FROM information_schema.columns WHERE table_name = 'photos' AND column_name = 'tags') <> 'jsonb' THEN
        ALTER TABLE photos ALTER COLUMN tags DROP DEFAULT;
        ALTER TABLE photos ALTER COLUMN tags TYPE JSONB USING tags::jsonb;
        ALTER TABLE photos ALTER COLUMN tags SET DEFAULT '[]'::jsonb;
      END IF;
    END $$;
  `)
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_photos_tags_gin ON photos USING GIN (tags)`)
  // Masquer un post du fil d'actualité sans toucher au contenu lui-même (album/photo restent
  // inchangés — visibilité, mise à la une, etc.) : un simple drapeau lu uniquement par la requête du
  // fil (feed.ts), jamais affiché ni réutilisé ailleurs.
  await pool.query(`ALTER TABLE voyages ADD COLUMN IF NOT EXISTS "hiddenFromFeed" BOOLEAN NOT NULL DEFAULT FALSE`)
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS "hiddenFromFeed" BOOLEAN NOT NULL DEFAULT FALSE`)
  // Retouche de photo (routes/photoEdit.ts) : fichier d'origine conservé ({ key, url, width, height })
  // et réglages de l'éditeur, tous deux NULL tant que la photo n'a pas été retouchée.
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS "originalPhoto" TEXT`)
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS "editSettings" TEXT`)
  // Vidéos d'album (type = 'video') : fichier MP4 compressé dans le navigateur ("videoUrl" / "videoKey"),
  // durée en secondes ; url / "publicId" désignent leur image d'aperçu, comme une photo.
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS "videoUrl" TEXT`)
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS "videoKey" TEXT`)
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS duration DOUBLE PRECISION`)
  // Heure de prise de vue ("HH:MM:SS") : ordre des photos d'un même jour (tri par date d'un album).
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS "takenTime" TEXT`)
  // Likes / commentaires désactivables par le propriétaire d'un album — s'applique à l'album et à
  // toutes ses photos (cf. getInteractionSettings dans ownership.ts).
  await pool.query(`ALTER TABLE voyages ADD COLUMN IF NOT EXISTS "likesDisabled" BOOLEAN NOT NULL DEFAULT FALSE`)
  // Tri des photos de l'album (choisi par son créateur, le même pour tous) : 'date-asc' (plus anciennes
  // d'abord, par défaut), 'date-desc' ou 'custom' (ordre réorganisé).
  await pool.query(`ALTER TABLE voyages ADD COLUMN IF NOT EXISTS photo_sort TEXT NOT NULL DEFAULT 'date-asc'`)
  // Migration ponctuelle : le défaut était 'date-desc' (plus récentes d'abord). Tant que la colonne a
  // encore cet ancien défaut, tous les albums triés par date passent en 'date-asc' (les ordres
  // personnalisés ne bougent pas), puis le défaut change — ce qui empêche de le refaire.
  const { rows: photoSortDefault } = await pool.query<{ column_default: string | null }>(
    `SELECT column_default FROM information_schema.columns WHERE table_name = 'voyages' AND column_name = 'photo_sort'`
  )
  if (photoSortDefault[0]?.column_default?.includes('date-desc')) {
    await pool.query(`UPDATE voyages SET photo_sort = 'date-asc' WHERE photo_sort = 'date-desc'`)
    await pool.query(`ALTER TABLE voyages ALTER COLUMN photo_sort SET DEFAULT 'date-asc'`)
  }
  await pool.query(`ALTER TABLE voyages ADD COLUMN IF NOT EXISTS "commentsDisabled" BOOLEAN NOT NULL DEFAULT FALSE`)
  // "Top adresses" du profil : jusqu'à 6 adresses mises en avant par leur propriétaire, affichées
  // en cartes dédiées à la fin de la section adresses du profil. Plafond appliqué côté backend
  // (voir addresses.ts), pas de colonne d'ordre — affichées par id (ordre d'ajout).
  await pool.query(`ALTER TABLE addresses ADD COLUMN IF NOT EXISTS "isTopAddress" BOOLEAN NOT NULL DEFAULT FALSE`)
  // Listes d'adresses communautaires ("Adresses de la communauté", Explorer) : chaque liste a un
  // créateur et un mode de contribution ('everyone' = tout le monde peut ajouter des adresses,
  // 'followers' = seuls les abonnés du créateur, en plus de lui-même). Pas de colonne "visibility" :
  // contrairement aux albums/photos/adresses, une liste est toujours visible par tout le monde — seul
  // le DROIT D'AJOUTER des adresses est restreint par contribution_scope, jamais le droit de voir.
  await pool.query(`CREATE TABLE IF NOT EXISTS address_lists (
    id SERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    user_id INTEGER NOT NULL REFERENCES users(id),
    contribution_scope TEXT NOT NULL DEFAULT 'everyone',
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`)
  // Zoom par défaut de la carte, réglable par le créateur de la liste (bouton "Enregistrer ce zoom"
  // dans AddressListDetailPage.vue) — NULL tant qu'il n'a jamais été réglé, la carte retombe alors
  // sur un zoom calculé automatiquement (voir AddressesMap.vue).
  await pool.query(`ALTER TABLE address_lists ADD COLUMN IF NOT EXISTS default_zoom INTEGER`)
  // Une adresse ajoutée à une liste reste la propriété de qui l'a ajoutée (`added_by`) — les listes
  // référencent des adresses existantes du répertoire personnel de chacun, elles n'en sont jamais
  // propriétaires. ON DELETE CASCADE des deux côtés : supprimer la liste supprime ses items,
  // supprimer une adresse la retire de toutes les listes où elle apparaît.
  await pool.query(`CREATE TABLE IF NOT EXISTS address_list_items (
    id SERIAL PRIMARY KEY,
    list_id INTEGER NOT NULL REFERENCES address_lists(id) ON DELETE CASCADE,
    address_id INTEGER NOT NULL REFERENCES addresses(id) ON DELETE CASCADE,
    added_by INTEGER NOT NULL REFERENCES users(id),
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (list_id, address_id)
  )`)
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_address_list_items_list ON address_list_items(list_id)`)
  await migrateVoyageCountriesToArray()
  await pool.query(`CREATE TABLE IF NOT EXISTS invites (
    id SERIAL PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    created_by INTEGER NOT NULL REFERENCES users(id),
    used_by INTEGER REFERENCES users(id),
    used_at TIMESTAMP,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`)
  // Inscription en attente de confirmation par email (voir routes/auth.ts) : aucun compte
  // dans `users` tant que le lien reçu par email n'a pas été cliqué.
  await pool.query(`CREATE TABLE IF NOT EXISTS pending_registrations (
    id SERIAL PRIMARY KEY,
    email TEXT NOT NULL,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    username TEXT NOT NULL,
    birth_date DATE,
    password_hash TEXT NOT NULL,
    confirmation_token TEXT UNIQUE NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    last_sent_at TIMESTAMP NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMP NOT NULL
  )`)
  // Date de naissance retirée de l'inscription : plus obligatoire (bases existantes ; colonnes
  // conservées pour les comptes déjà créés, plus jamais remplies ni lues).
  await pool.query(`ALTER TABLE pending_registrations ALTER COLUMN birth_date DROP NOT NULL`)
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_pending_registrations_email ON pending_registrations(email)`)
  // Demande d'inscription faite avec Google (inscriptions sur validation) : pas de mot de passe.
  await pool.query(`ALTER TABLE pending_registrations ADD COLUMN IF NOT EXISTS google_id TEXT`)
  await pool.query(`ALTER TABLE pending_registrations ALTER COLUMN password_hash DROP NOT NULL`)
  // Inscription sur validation d'un admin (routes/auth.ts) : NULL = demande en attente. Les inscriptions
  // déjà en cours à l'ajout de la colonne (email déjà envoyé) sont considérées validées (DEFAULT NOW()
  // appliqué aux lignes existantes, puis retiré).
  await pool.query(`ALTER TABLE pending_registrations ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ DEFAULT NOW()`)
  await pool.query(`ALTER TABLE pending_registrations ALTER COLUMN approved_at DROP DEFAULT`)
  // Date d'acceptation des CGU (case obligatoire à l'inscription), recopiée sur le compte à la confirmation.
  // NULL pour les comptes créés avant les CGU.
  await pool.query(`ALTER TABLE pending_registrations ADD COLUMN IF NOT EXISTS cgu_accepted_at TIMESTAMPTZ`)
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS cgu_accepted_at TIMESTAMPTZ`)
  await pool.query(`CREATE TABLE IF NOT EXISTS follows (
    follower_id INTEGER NOT NULL REFERENCES users(id),
    followed_id INTEGER NOT NULL REFERENCES users(id),
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    PRIMARY KEY (follower_id, followed_id),
    CHECK (follower_id <> followed_id)
  )`)
  // Préférences « me prévenir de ses nouveaux albums / listes / adresses » (bouton cloche du profil
  // suivi) : retirées le 2026-11-21 avec ces notifications.
  await pool.query(`ALTER TABLE follows DROP COLUMN IF EXISTS "notifyNewVoyage"`)
  await pool.query(`ALTER TABLE follows DROP COLUMN IF EXISTS "notifyNewAddressList"`)
  await pool.query(`ALTER TABLE follows DROP COLUMN IF EXISTS "notifyNewAddress"`)
  // Le système d'amis (bidirectionnel, demande/acceptation) a été remplacé par le follow
  // (unidirectionnel, table `follows` déjà existante) — table conservée à ce stade en base
  // pour ne rien perdre silencieusement, mais plus aucune route/UI ne l'utilise.
  await pool.query(`DROP TABLE IF EXISTS friendships`)

  await pool.query(`CREATE TABLE IF NOT EXISTS follow_requests (
    follower_id INTEGER NOT NULL REFERENCES users(id),
    followed_id INTEGER NOT NULL REFERENCES users(id),
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    PRIMARY KEY (follower_id, followed_id),
    CHECK (follower_id <> followed_id)
  )`)

  await pool.query(`CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY,
    recipient_id INTEGER NOT NULL REFERENCES users(id),
    actor_id INTEGER REFERENCES users(id),
    type TEXT NOT NULL,
    target_type TEXT,
    target_id INTEGER,
    read_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`)
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON notifications(recipient_id, read_at, created_at DESC)`)
  // Types retirés le 2026-11-21 : nouvel album / liste / adresse d'une personne suivie, photo tirée
  // pour le défi (remplacée par le rappel quotidien, lib/challengeReminder.ts), photos ajoutées à un
  // album partagé.
  await pool.query(
    `DELETE FROM notifications WHERE type IN ('new_voyage', 'new_address_list', 'new_address', 'challenge_photo', 'shared_photos_added')`
  )

  await pool.query(`CREATE TABLE IF NOT EXISTS likes (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    target_type TEXT NOT NULL,
    target_id INTEGER NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, target_type, target_id)
  )`)
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_likes_target ON likes(target_type, target_id)`)

  await pool.query(`CREATE TABLE IF NOT EXISTS comments (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    target_type TEXT NOT NULL,
    target_id INTEGER NOT NULL,
    body TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    edited_at TIMESTAMP,
    deleted_at TIMESTAMP
  )`)
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_comments_target ON comments(target_type, target_id)`)

  await rebuildPaysAsReferenceTable()
  await pool.query(`CREATE TABLE IF NOT EXISTS pays (
    id SERIAL PRIMARY KEY,
    nom TEXT NOT NULL UNIQUE,
    code TEXT NOT NULL UNIQUE
  )`)
  await seedPays()

  await seedAdminUser()
  await seedAdminBio()
  await migrateOwnershipAndVisibility()

  // Planificateur de voyage ("Planifier un voyage") : un plan appartient à son créateur, et se
  // décompose en une liste ORDONNÉE d'éléments (`trip_items`) de deux types — 'block' (une
  // ville/un lieu, avec ses propres lieux à visiter dans `trip_places`) ou 'note' (texte libre
  // entre deux blocs, ex. "réserver le train telle date", éventuellement un billet de
  // transport avec son propre coût). `position` (pas d'ordre implicite par id) permet le
  // réordonnancement par glisser-déposer des blocs/notes entre eux.
  await pool.query(`CREATE TABLE IF NOT EXISTS trip_plans (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    title TEXT NOT NULL,
    destination TEXT NOT NULL,
    start_date TEXT,
    end_date TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`)
  // Un participant peut être un vrai compte (user_id renseigné — peut alors ouvrir/modifier le
  // plan, selon `role`) ou une simple étiquette pour la répartition du budget (user_id NULL,
  // "il existe mais il n'a pas accès" — demande explicite). Le créateur est inséré comme
  // participant `role = 'owner'` dès la création du plan (voir tripPlans.ts).
  await pool.query(`CREATE TABLE IF NOT EXISTS trip_participants (
    id SERIAL PRIMARY KEY,
    trip_plan_id INTEGER NOT NULL REFERENCES trip_plans(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id),
    display_name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'participant',
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`)
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_trip_participants_plan ON trip_participants(trip_plan_id)`)
  // `amount`/`currency`/`payer_participant_ids` sont portés directement par l'item (bloc OU note)
  // plutôt que par une table de dépenses séparée : un item EST la dépense (ex. un billet de train
  // en note, ou une nuit d'hôtel au niveau du bloc entier). `payer_participant_ids` est un tableau
  // JSON d'ids de `trip_participants` (même convention que `interests` sur `users` : colonne TEXT
  // contenant du JSON) — NULL ou vide = réparti entre TOUS les participants du plan.
  await pool.query(`CREATE TABLE IF NOT EXISTS trip_items (
    id SERIAL PRIMARY KEY,
    trip_plan_id INTEGER NOT NULL REFERENCES trip_plans(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    position INTEGER NOT NULL DEFAULT 0,
    title TEXT,
    start_date TEXT,
    end_date TEXT,
    note_text TEXT,
    transport_type TEXT,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    amount NUMERIC(10, 2),
    currency TEXT NOT NULL DEFAULT 'EUR',
    payer_participant_ids TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`)
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_trip_items_plan ON trip_items(trip_plan_id)`)
  // Un lieu dans un bloc peut référencer une adresse existante du répertoire personnel
  // (`address_id`, pour hériter sa photo) ou être un point ajouté à la volée depuis la recherche
  // de lieu (geocode.ts) sans jamais devenir une vraie "adresse" — d'où les champs dupliqués
  // (title/latitude/longitude/photo_url) plutôt qu'une FK obligatoire.
  await pool.query(`CREATE TABLE IF NOT EXISTS trip_places (
    id SERIAL PRIMARY KEY,
    trip_item_id INTEGER NOT NULL REFERENCES trip_items(id) ON DELETE CASCADE,
    position INTEGER NOT NULL DEFAULT 0,
    address_id INTEGER REFERENCES addresses(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    photo_url TEXT,
    note_text TEXT,
    amount NUMERIC(10, 2),
    currency TEXT NOT NULL DEFAULT 'EUR',
    payer_participant_ids TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`)
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_trip_places_item ON trip_places(trip_item_id)`)
  // Type(s) d'adresse (même format que "typeOfAdress" sur `addresses`/`GeocodeResult` — un tableau
  // JSON en TEXT) : hérité de l'adresse liée si `address_id` est renseigné, ou deviné depuis la
  // catégorie OSM (geocode.ts) pour un lieu ajouté à la volée. Affiché avec icône/couleur
  // (adresseTypeConfig.ts) sur la carte du plan et sur la card du lieu.
  await pool.query(`ALTER TABLE trip_places ADD COLUMN IF NOT EXISTS "typeOfAdress" TEXT NOT NULL DEFAULT '[]'`)
  // Découpage jour par jour d'un bloc (demande explicite) : un "jour" n'est jamais stocké tel quel
  // (juste calculé entre start_date/end_date du bloc, cf. tripDays.ts côté front) — seules ces deux
  // colonnes d'affectation le sont, NULL pour tout lieu créé avant cette migration (regroupé dans un
  // bucket "Non classé" côté UI plutôt que deviné/backfillé).
  await pool.query(`ALTER TABLE trip_places ADD COLUMN IF NOT EXISTS day_date DATE`)
  await pool.query(`ALTER TABLE trip_places ADD COLUMN IF NOT EXISTS time_of_day TEXT`)
  // Billets de transport (train/avion/voiture/bateau/autre) rattachés à un jour précis d'un bloc,
  // avec heures + lieux de départ/arrivée en texte libre — même famille que trip_places (dupliqué
  // plutôt que fusionné : un billet n'a ni coordonnées ni adresse liée, un lieu n'a pas d'horaires).
  await pool.query(`CREATE TABLE IF NOT EXISTS trip_tickets (
    id SERIAL PRIMARY KEY,
    trip_item_id INTEGER NOT NULL REFERENCES trip_items(id) ON DELETE CASCADE,
    day_date DATE NOT NULL,
    position INTEGER NOT NULL DEFAULT 0,
    transport_type TEXT NOT NULL DEFAULT 'train',
    departure_place TEXT,
    arrival_place TEXT,
    departure_time TEXT,
    arrival_time TEXT,
    note_text TEXT,
    amount NUMERIC(10, 2),
    currency TEXT NOT NULL DEFAULT 'EUR',
    payer_participant_ids TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`)
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_trip_tickets_item ON trip_tickets(trip_item_id)`)
  // Billets : sans jour tant qu'ils sont dans « À visiter », placés à un moment de la journée, et
  // fichier joint (PDF ou image du billet, stocké sur R2, servi seulement aux membres du voyage).
  await pool.query(`ALTER TABLE trip_tickets ALTER COLUMN day_date DROP NOT NULL`)
  await pool.query(`ALTER TABLE trip_tickets ADD COLUMN IF NOT EXISTS time_of_day TEXT`)
  await pool.query(`ALTER TABLE trip_tickets ADD COLUMN IF NOT EXISTS attachment_key TEXT`)
  await pool.query(`ALTER TABLE trip_tickets ADD COLUMN IF NOT EXISTS attachment_name TEXT`)
  await pool.query(`ALTER TABLE trip_tickets ADD COLUMN IF NOT EXISTS attachment_type TEXT`)
  // Prix d'une adresse / d'un billet : par personne (chaque inscrit le paie) ou total (partagé entre
  // les inscrits) ; NULL = ancien prix, total. Les inscrits sont `payer_participant_ids`.
  await pool.query(`ALTER TABLE trip_places ADD COLUMN IF NOT EXISTS price_mode TEXT`)
  // Adresse ajoutée à la main : adresse en texte, position facultative (pas trouvée par la recherche).
  await pool.query(`ALTER TABLE trip_places ADD COLUMN IF NOT EXISTS address_text TEXT`)
  // Heures facultatives d'une adresse (« HH:MM »), pour l'onglet Calendrier et l'export .ics.
  await pool.query(`ALTER TABLE trip_places ADD COLUMN IF NOT EXISTS start_time TEXT`)
  await pool.query(`ALTER TABLE trip_places ADD COLUMN IF NOT EXISTS end_time TEXT`)
  await pool.query(`ALTER TABLE trip_places ALTER COLUMN latitude DROP NOT NULL`)
  await pool.query(`ALTER TABLE trip_places ALTER COLUMN longitude DROP NOT NULL`)
  await pool.query(`ALTER TABLE trip_tickets ADD COLUMN IF NOT EXISTS price_mode TEXT`)
  // Trajet en voiture : carburant estimé et péages (le prix du billet est leur somme).
  await pool.query(`ALTER TABLE trip_tickets ADD COLUMN IF NOT EXISTS fuel_amount NUMERIC(10, 2)`)
  await pool.query(`ALTER TABLE trip_tickets ADD COLUMN IF NOT EXISTS toll_amount NUMERIC(10, 2)`)
  // Voiture de location : prix de la location (le prix du trajet = location + carburant + péages).
  await pool.query(`ALTER TABLE trip_tickets ADD COLUMN IF NOT EXISTS rental_amount NUMERIC(10, 2)`)
  // Fichiers d'un billet (plusieurs : un par voyageur, rattaché à un participant ou non). Les anciens
  // fichiers uniques (trip_tickets.attachment_*) y sont repris une fois.
  await pool.query(`CREATE TABLE IF NOT EXISTS trip_ticket_files (
    id SERIAL PRIMARY KEY,
    ticket_id INTEGER NOT NULL REFERENCES trip_tickets(id) ON DELETE CASCADE,
    participant_id INTEGER REFERENCES trip_participants(id) ON DELETE SET NULL,
    r2_key TEXT NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`)
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_trip_ticket_files_ticket ON trip_ticket_files(ticket_id)`)
  // Billets joints à une adresse (entrée d'un musée…), comme ceux d'un billet de transport.
  await pool.query(`CREATE TABLE IF NOT EXISTS trip_place_files (
    id SERIAL PRIMARY KEY,
    place_id INTEGER NOT NULL REFERENCES trip_places(id) ON DELETE CASCADE,
    participant_id INTEGER REFERENCES trip_participants(id) ON DELETE SET NULL,
    r2_key TEXT NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`)
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_trip_place_files_place ON trip_place_files(place_id)`)
  // Notes d'une journée d'étape : à un moment (matin, midi…) ou « À caler » (time_of_day NULL).
  await pool.query(`CREATE TABLE IF NOT EXISTS trip_day_notes (
    id SERIAL PRIMARY KEY,
    trip_item_id INTEGER NOT NULL REFERENCES trip_items(id) ON DELETE CASCADE,
    day_date DATE NOT NULL,
    time_of_day TEXT,
    text TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`)
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_trip_day_notes_item ON trip_day_notes(trip_item_id)`)
  // Notes glissables parmi les adresses et billets du jour (position commune), avec horaire et prix
  // facultatifs (prix partagé entre tous les participants, ou par personne).
  await pool.query(`ALTER TABLE trip_day_notes ADD COLUMN IF NOT EXISTS position INTEGER NOT NULL DEFAULT 0`)
  await pool.query(`ALTER TABLE trip_day_notes ADD COLUMN IF NOT EXISTS start_time TEXT`)
  await pool.query(`ALTER TABLE trip_day_notes ADD COLUMN IF NOT EXISTS end_time TEXT`)
  await pool.query(`ALTER TABLE trip_day_notes ADD COLUMN IF NOT EXISTS amount NUMERIC`)
  await pool.query(`ALTER TABLE trip_day_notes ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'EUR'`)
  await pool.query(`ALTER TABLE trip_day_notes ADD COLUMN IF NOT EXISTS price_mode TEXT`)
  // Hébergements d'une étape : nuits de check_in_date (incluse) à check_out_date (exclue), prix
  // (total par défaut) et inscrits (« qui dort là »).
  await pool.query(`CREATE TABLE IF NOT EXISTS trip_stays (
    id SERIAL PRIMARY KEY,
    trip_item_id INTEGER NOT NULL REFERENCES trip_items(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    check_in_date DATE NOT NULL,
    check_out_date DATE NOT NULL,
    check_in_time TEXT,
    check_out_time TEXT,
    link TEXT,
    note_text TEXT,
    amount NUMERIC(10, 2),
    currency TEXT NOT NULL DEFAULT 'EUR',
    price_mode TEXT NOT NULL DEFAULT 'total',
    payer_participant_ids TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`)
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_trip_stays_item ON trip_stays(trip_item_id)`)
  // Lien public de l'aperçu d'un voyage (secret, désactivable).
  await pool.query(`ALTER TABLE trip_plans ADD COLUMN IF NOT EXISTS share_token TEXT UNIQUE`)
  // Identifiant aléatoire des adresses des pages (/plans/<slug>) : donné aux voyages qui n'en ont pas.
  await pool.query(`ALTER TABLE trip_plans ADD COLUMN IF NOT EXISTS slug TEXT UNIQUE`)
  // Invitation d'un compte à un voyage : 'pending' tant qu'il n'a pas accepté (NULL : membre).
  await pool.query(`ALTER TABLE trip_participants ADD COLUMN IF NOT EXISTS invite_status TEXT`)
  // Voyage archivé par un participant (pour lui seul).
  await pool.query(`ALTER TABLE trip_participants ADD COLUMN IF NOT EXISTS archived_at TIMESTAMP`)
  // Miniature de la couverture d'un album (lib/coverThumbs.ts) et couverture dont elle provient.
  await pool.query(`ALTER TABLE voyages ADD COLUMN IF NOT EXISTS cover_thumb TEXT`)
  await pool.query(`ALTER TABLE voyages ADD COLUMN IF NOT EXISTS cover_thumb_src TEXT`)
  // Plan d'exemple : copie du voyage modèle, donnée une fois à chaque compte (tripPlans.ts).
  await pool.query(`ALTER TABLE trip_plans ADD COLUMN IF NOT EXISTS is_example BOOLEAN NOT NULL DEFAULT FALSE`)
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS trip_example_seeded BOOLEAN NOT NULL DEFAULT FALSE`)
  const { rows: plansWithoutSlug } = await pool.query<{ id: number }>('SELECT id FROM trip_plans WHERE slug IS NULL')
  for (const { id } of plansWithoutSlug) await pool.query('UPDATE trip_plans SET slug = $1 WHERE id = $2', [newPlanSlug(), id])
  // Réservation d'un hébergement (PDF, photo), comme les billets.
  await pool.query(`CREATE TABLE IF NOT EXISTS trip_stay_files (
    id SERIAL PRIMARY KEY,
    stay_id INTEGER NOT NULL REFERENCES trip_stays(id) ON DELETE CASCADE,
    participant_id INTEGER REFERENCES trip_participants(id) ON DELETE SET NULL,
    r2_key TEXT NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`)
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_trip_stay_files_stay ON trip_stay_files(stay_id)`)
  await pool.query(`INSERT INTO trip_ticket_files (ticket_id, r2_key, name, type)
    SELECT id, attachment_key, COALESCE(attachment_name, 'billet'), COALESCE(attachment_type, 'application/pdf')
    FROM trip_tickets WHERE attachment_key IS NOT NULL`)
  await pool.query(`UPDATE trip_tickets SET attachment_key = NULL, attachment_name = NULL, attachment_type = NULL WHERE attachment_key IS NOT NULL`)

  // Finances perso (page admin, cf. routes/finance.ts)
  await pool.query(`CREATE TABLE IF NOT EXISTS finance_sections (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    color_index INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`)
  await pool.query(`CREATE TABLE IF NOT EXISTS finance_transactions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    label TEXT NOT NULL,
    amount NUMERIC(12, 2) NOT NULL,
    section_id INTEGER REFERENCES finance_sections(id) ON DELETE SET NULL,
    source TEXT NOT NULL DEFAULT 'manual',
    import_hash TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, import_hash)
  )`)
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_finance_transactions_user_date ON finance_transactions(user_id, date)`)
  await pool.query(`ALTER TABLE finance_transactions ADD COLUMN IF NOT EXISTS comment TEXT`)
  // Groupes de sections ("super sections") + ordre manuel des sections et des groupes
  await pool.query(`CREATE TABLE IF NOT EXISTS finance_groups (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    color_index INTEGER NOT NULL DEFAULT 0,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`)
  await pool.query(`ALTER TABLE finance_sections ADD COLUMN IF NOT EXISTS position INTEGER NOT NULL DEFAULT 0`)
  await pool.query(
    `ALTER TABLE finance_sections ADD COLUMN IF NOT EXISTS group_id INTEGER REFERENCES finance_groups(id) ON DELETE SET NULL`
  )
  // Sections et groupes propres à un mois ('YYYY-MM'). Rattrapage des anciens (sans mois) : le mois
  // où la section a le plus d'opérations, sinon le dernier mois d'opérations du compte, sinon le mois
  // de création ; un groupe prend le mois de ses sections. Idempotent (WHERE month IS NULL).
  await pool.query(`ALTER TABLE finance_sections ADD COLUMN IF NOT EXISTS month TEXT`)
  await pool.query(`ALTER TABLE finance_groups ADD COLUMN IF NOT EXISTS month TEXT`)
  await pool.query(`UPDATE finance_sections s SET month = COALESCE(
      (SELECT to_char(t.date, 'YYYY-MM') FROM finance_transactions t WHERE t.section_id = s.id
       GROUP BY 1 ORDER BY count(*) DESC, 1 DESC LIMIT 1),
      (SELECT to_char(max(t.date), 'YYYY-MM') FROM finance_transactions t WHERE t.user_id = s.user_id),
      to_char(s.created_at, 'YYYY-MM'))
    WHERE s.month IS NULL`)
  await pool.query(`UPDATE finance_groups g SET month = COALESCE(
      (SELECT max(s.month) FROM finance_sections s WHERE s.group_id = g.id),
      (SELECT to_char(max(t.date), 'YYYY-MM') FROM finance_transactions t WHERE t.user_id = g.user_id),
      to_char(g.created_at, 'YYYY-MM'))
    WHERE g.month IS NULL`)
  // Correspondances libellé du relevé → vrai nom du commerce ("DEYAN" → "Resto turc Conflans"),
  // appliquées à l'affichage côté client à toutes les lignes dont le libellé contient le motif.
  await pool.query(`CREATE TABLE IF NOT EXISTS finance_aliases (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    pattern TEXT NOT NULL,
    alias TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`)
  await pool.query(
    `CREATE UNIQUE INDEX IF NOT EXISTS idx_finance_aliases_user_pattern ON finance_aliases(user_id, lower(pattern))`
  )
  // Visibilité photo par photo : l'album contraint celle de ses photos (cf. lib/photoVisibility.ts) —
  // album privé : photos privées ; album abonnés : plus de photo publique. Idempotent.
  await pool.query(`UPDATE photos p
      SET visibility = CASE WHEN v.visibility = 'followers' THEN 'followers' ELSE 'private' END
     FROM voyages v
    WHERE v.folder = p.voyage_folder
      AND NOT v.is_shared
      AND ((v.visibility NOT IN ('public', 'followers') AND p.visibility <> 'private')
        OR (v.visibility = 'followers' AND p.visibility = 'public'))`)
  // Album partagé : toutes ses photos publiques (visibles par tous ceux qui voient l'album). Idempotent.
  await pool.query(`UPDATE photos p SET visibility = 'public'
     FROM voyages v WHERE v.folder = p.voyage_folder AND v.is_shared AND p.visibility <> 'public'`)
  // Couverture d'album moins ouverte que l'album (photo « abonnés » d'un album public…) : remplacée
  // par la première photo possible (cf. canBeAlbumCover). Idempotent.
  const { rows: restrictedCovers } = await pool.query<{ folder: string }>(`SELECT DISTINCT v.folder FROM voyages v
      JOIN photos p ON p.voyage_folder = v.folder AND p.url = v.picture
     WHERE NOT v.is_shared
       AND ((v.visibility = 'public' AND p.visibility <> 'public')
         OR (v.visibility = 'followers' AND p.visibility NOT IN ('public', 'followers')))`)
  for (const { folder } of restrictedCovers) await refreshAlbumCover(folder)
  // Note libre de la page Finances, une par mois ('YYYY-MM'). Reprise de l'ancienne note unique
  // (finance_notes, éphémère) dans le mois où elle a été écrite, puis suppression de l'ancienne table.
  await pool.query(`CREATE TABLE IF NOT EXISTS finance_month_notes (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    month TEXT NOT NULL,
    content TEXT NOT NULL DEFAULT '',
    updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, month)
  )`)
  await pool.query(`DO $$ BEGIN
    IF to_regclass('finance_notes') IS NOT NULL THEN
      INSERT INTO finance_month_notes (user_id, month, content, updated_at)
        SELECT user_id, to_char(updated_at, 'YYYY-MM'), content, updated_at FROM finance_notes WHERE content <> ''
        ON CONFLICT (user_id, month) DO NOTHING;
      DROP TABLE finance_notes;
    END IF;
  END $$`)

  // ─── Défi quotidien (cf. routes/challenges.ts) ────────────────────────────────────────────
  // Un défi par jour (heure de Paris), désactivable par un admin avec un message affiché à tous.
  await pool.query(`CREATE TABLE IF NOT EXISTS daily_challenges (
    challenge_date DATE PRIMARY KEY,
    disabled BOOLEAN NOT NULL DEFAULT FALSE,
    disabled_message TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`)
  // Les 5 photos tirées pour le jour, avec la réponse figée au moment du tirage (coordonnées, pays,
  // continent) : modifier ou supprimer la photo ensuite ne change ni la réponse ni les scores.
  await pool.query(`CREATE TABLE IF NOT EXISTS daily_challenge_photos (
    challenge_date DATE NOT NULL REFERENCES daily_challenges(challenge_date) ON DELETE CASCADE,
    round SMALLINT NOT NULL,
    photo_id INTEGER REFERENCES photos(id) ON DELETE SET NULL,
    image_url TEXT NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    country_code TEXT NOT NULL,
    continent TEXT NOT NULL,
    PRIMARY KEY (challenge_date, round)
  )`)
  // Une tentative par utilisateur et par jour : position courante (round / étape) pour reprendre une
  // partie quittée en cours, score cumulé, date de fin.
  await pool.query(`CREATE TABLE IF NOT EXISTS challenge_attempts (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    challenge_date DATE NOT NULL REFERENCES daily_challenges(challenge_date) ON DELETE CASCADE,
    current_round SMALLINT NOT NULL DEFAULT 1,
    current_step SMALLINT NOT NULL DEFAULT 1,
    total_score INTEGER NOT NULL DEFAULT 0,
    started_at TIMESTAMP NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMP,
    UNIQUE (user_id, challenge_date)
  )`)
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_challenge_attempts_date ON challenge_attempts(challenge_date)`)
  // Réponse de chaque étape (1 continent, 2 pays, 3 lieu) et points obtenus.
  await pool.query(`CREATE TABLE IF NOT EXISTS challenge_answers (
    attempt_id INTEGER NOT NULL REFERENCES challenge_attempts(id) ON DELETE CASCADE,
    round SMALLINT NOT NULL,
    step SMALLINT NOT NULL,
    continent TEXT,
    country_code TEXT,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    distance_km DOUBLE PRECISION,
    points INTEGER NOT NULL,
    answered_at TIMESTAMP NOT NULL DEFAULT NOW(),
    PRIMARY KEY (attempt_id, round, step)
  )`)
  // Photos du défi indépendantes des albums (cf. lib/challengePhotos.ts) : copie propre au défi
  // (snapshot_key), auteur (owner_id, pour la suppression de compte), photo d'origine même après
  // copie entre albums (source_root_id, pour ne jamais retirer la même image), retrait différé à
  // minuit (retire_pending) puis effacement (removed).
  await pool.query(`ALTER TABLE daily_challenge_photos ADD COLUMN IF NOT EXISTS snapshot_key TEXT`)
  await pool.query(`ALTER TABLE daily_challenge_photos ADD COLUMN IF NOT EXISTS owner_id INTEGER`)
  await pool.query(`ALTER TABLE daily_challenge_photos ADD COLUMN IF NOT EXISTS source_root_id INTEGER`)
  await pool.query(`ALTER TABLE daily_challenge_photos ADD COLUMN IF NOT EXISTS retire_pending BOOLEAN NOT NULL DEFAULT FALSE`)
  await pool.query(`ALTER TABLE daily_challenge_photos ADD COLUMN IF NOT EXISTS removed BOOLEAN NOT NULL DEFAULT FALSE`)
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_daily_challenge_photos_owner ON daily_challenge_photos(owner_id)`)
  // Copie d'une photo vers un autre album (transferPhotos) : photo d'origine (pas de clé étrangère,
  // l'originale peut être supprimée ensuite).
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS copied_from INTEGER`)
  // Albums partagés (cf. lib/sharedAlbums.ts) : membres invités, notes par auteur, texte figé des
  // notifications (titre d'un album supprimé, nombre de photos ajoutées).
  await pool.query(`ALTER TABLE voyages ADD COLUMN IF NOT EXISTS is_shared BOOLEAN NOT NULL DEFAULT FALSE`)
  // Design de la carte de l'album (livre cuir, carnet, spirale…), NULL = livre classique.
  await pool.query(`ALTER TABLE voyages ADD COLUMN IF NOT EXISTS card_style TEXT`)
  // Design « autres styles » mis de côté à la fin d'un premium (rétabli s'il redevient premium).
  await pool.query(`ALTER TABLE voyages ADD COLUMN IF NOT EXISTS premium_card_style TEXT`)
  // Offre du compte (lib/plans.ts) : gratuit / premium, date de fin, et suivi de la fin de premium
  // (jour X, rappel à X+7, suppression à X+15).
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'free'`)
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS premium_until TIMESTAMPTZ`)
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS premium_ended_at TIMESTAMPTZ`)
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS premium_reminder_sent_at TIMESTAMPTZ`)
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS premium_cleanup_at TIMESTAMPTZ`)
  // Abonnement (réglages › Abonnement) : début du premium en cours, résiliation à la fin de la période.
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS premium_since TIMESTAMPTZ`)
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS premium_cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE`)
  await pool.query(`CREATE TABLE IF NOT EXISTS voyage_members (
    voyage_id INTEGER NOT NULL REFERENCES voyages(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending',
    invited_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    PRIMARY KEY (voyage_id, user_id)
  )`)
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_voyage_members_user ON voyage_members(user_id)`)
  await pool.query(`CREATE TABLE IF NOT EXISTS voyage_member_notes (
    voyage_id INTEGER NOT NULL REFERENCES voyages(id) ON DELETE CASCADE,
    day_num INTEGER NOT NULL,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
    PRIMARY KEY (voyage_id, day_num, user_id)
  )`)
  await pool.query(`ALTER TABLE notifications ADD COLUMN IF NOT EXISTS meta TEXT`)
  // Signalements de photos (routes/photoReports.ts) : un par utilisateur et par photo, supprimés avec
  // la photo ; traités depuis le board admin › Gestion.
  await pool.query(`CREATE TABLE IF NOT EXISTS photo_reports (
    id SERIAL PRIMARY KEY,
    photo_id INTEGER NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
    reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reason TEXT NOT NULL,
    comment TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (photo_id, reporter_id)
  )`)
  // Vues et téléchargements des photos (routes/photoStats.ts) : compteurs sur la photo, et une ligne
  // par personne et par jour pour ne compter qu'une vue.
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS view_count INTEGER NOT NULL DEFAULT 0`)
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS download_count INTEGER NOT NULL DEFAULT 0`)
  await pool.query(`CREATE TABLE IF NOT EXISTS photo_views (
    photo_id INTEGER NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    viewed_on DATE NOT NULL DEFAULT CURRENT_DATE,
    PRIMARY KEY (photo_id, user_id, viewed_on)
  )`)
  // Centre d'aide (routes/help.ts) : catégories et sujets gérés par les admins.
  await pool.query(`CREATE TABLE IF NOT EXISTS help_categories (
    id SERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    icon TEXT NOT NULL DEFAULT 'mdiFolderOutline',
    position INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`)
  await pool.query(`CREATE TABLE IF NOT EXISTS help_topics (
    id SERIAL PRIMARY KEY,
    category_id INTEGER NOT NULL REFERENCES help_categories(id),
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    icon TEXT NOT NULL DEFAULT 'mdiHelpCircleOutline',
    content TEXT NOT NULL DEFAULT '',
    position INTEGER NOT NULL DEFAULT 0,
    published BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`)
  await seedHelpCenter()
  // Badges et succès déjà obtenus (lib/awards.ts) : notification « Nouveau badge / succès » pour les suivants
  await pool.query(`CREATE TABLE IF NOT EXISTS user_awards (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    award_key TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, award_key)
  )`)
  await seedAwards()
  // Emails envoyés (quotas Resend, page admin « Ressources & limites »).
  await pool.query(`CREATE TABLE IF NOT EXISTS email_log (
    id SERIAL PRIMARY KEY,
    kind TEXT NOT NULL,
    sent_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`)
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_email_log_sent_at ON email_log(sent_at)`)
  // Réglage de confidentialité « Ne pas utiliser mes photos dans le défi ».
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS challenge_opt_out BOOLEAN NOT NULL DEFAULT FALSE`)
  // Reconnaissance des personnes sur ses photos (routes/faces.ts, lib/faces.ts) : données privées
  // du propriétaire des photos, effacées quand il désactive la fonction.
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS faces_enabled BOOLEAN NOT NULL DEFAULT FALSE`)
  // Rangement de la bibliothèque d'albums (routes/library.ts) : NULL = rangement par défaut (par année).
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS library_layout JSONB`)
  // Notifications sur le téléphone (lib/push.ts) : appareils abonnés, et réglages par catégorie
  // (NULL = tout activé).
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS push_prefs JSONB`)
  await pool.query(`CREATE TABLE IF NOT EXISTS push_subscriptions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    endpoint TEXT NOT NULL UNIQUE,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    user_agent TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`)
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user ON push_subscriptions(user_id)`)
  // Personnes dont on ne veut plus de notifications (bouton « … » d'une notification), ni dans la
  // cloche ni sur le téléphone (notificationWantedSql, lib/notificationQuery.ts).
  await pool.query(`CREATE TABLE IF NOT EXISTS notification_mutes (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    muted_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, muted_user_id)
  )`)
  // Tâches quotidiennes déjà faites (ex. rappel du défi, lib/challengeReminder.ts) : une ligne par
  // tâche et par jour, pour ne jamais les refaire deux fois le même jour.
  await pool.query(`CREATE TABLE IF NOT EXISTS scheduled_job_runs (
    job TEXT NOT NULL,
    run_date DATE NOT NULL,
    ran_at TIMESTAMP NOT NULL DEFAULT NOW(),
    PRIMARY KEY (job, run_date)
  )`)
  await pool.query(`ALTER TABLE photos ADD COLUMN IF NOT EXISTS faces_scan_src TEXT`)
  await pool.query(`CREATE TABLE IF NOT EXISTS face_people (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`)
  await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_face_people_user_name ON face_people(user_id, lower(name))`)
  await pool.query(`CREATE TABLE IF NOT EXISTS photo_faces (
    id SERIAL PRIMARY KEY,
    photo_id INTEGER NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    box_x REAL NOT NULL,
    box_y REAL NOT NULL,
    box_w REAL NOT NULL,
    box_h REAL NOT NULL,
    score REAL NOT NULL DEFAULT 0,
    descriptor BYTEA NOT NULL,
    thumb BYTEA,
    person_id INTEGER REFERENCES face_people(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'unknown',
    similarity REAL,
    rejected_person_ids INTEGER[] NOT NULL DEFAULT '{}',
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`)
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_photo_faces_photo ON photo_faces(photo_id)`)
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_photo_faces_user_status ON photo_faces(user_id, status)`)
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_photo_faces_person ON photo_faces(person_id)`)
}

// Migration ponctuelle : l'ancienne table `pays` portait le contenu éditorial de la page
// Destinations (supprimée) — colonnes histoire/culture/interetsAVisiter/latitude/longitude/stats.
// On la supprime pour la recréer juste après comme simple table de référence (nom + code ISO).
// Idempotent : ne supprime que si l'ancienne forme est encore présente (colonne `histoire`).
async function rebuildPaysAsReferenceTable() {
  const { rows } = await pool.query<{ column_name: string }>(
    `SELECT column_name FROM information_schema.columns WHERE table_name = 'pays' AND column_name = 'histoire'`
  )
  if (rows.length > 0) {
    await pool.query('DROP TABLE pays')
  }
}

// La table `pays` est une liste de référence en lecture seule (autocomplete du champ "pays"
// des albums) : pas de contenu éditable par utilisateur, juste un seed statique.
async function seedPays() {
  for (const { nom, code } of PAYS_SEED) {
    await pool.query('INSERT INTO pays (nom, code) VALUES ($1, $2) ON CONFLICT (nom) DO NOTHING', [nom, code])
  }
  // Retirés du seed à la demande de l'utilisateur — l'insertion étant "ON CONFLICT DO NOTHING"
  // (jamais de suppression automatique), il faut les retirer explicitement s'ils existaient déjà.
  await pool.query(`DELETE FROM pays WHERE nom IN ('Afghanistan', 'Israël')`)
}

// Migration ponctuelle : un album pouvait avoir un seul pays (`country`, texte simple) — passe à
// plusieurs pays (`countries`, tableau JSON comme `locations`/`tags`). Idempotent : n'ajoute la
// colonne et ne bascule les données que si l'ancienne colonne `country` existe encore.
async function migrateVoyageCountriesToArray() {
  await pool.query(`ALTER TABLE voyages ADD COLUMN IF NOT EXISTS countries TEXT NOT NULL DEFAULT '[]'`)

  const { rows } = await pool.query<{ column_name: string }>(
    `SELECT column_name FROM information_schema.columns WHERE table_name = 'voyages' AND column_name = 'country'`
  )
  if (rows.length === 0) return

  const { rows: voyages } = await pool.query<{ id: number; country: string | null }>('SELECT id, country FROM voyages')
  for (const voyage of voyages) {
    if (voyage.country && voyage.country.trim()) {
      await pool.query('UPDATE voyages SET countries = $1 WHERE id = $2', [JSON.stringify([voyage.country]), voyage.id])
    }
  }
  await pool.query('ALTER TABLE voyages DROP COLUMN country')
}

// Retrofit ownership/visibilité sur le contenu existant (Phase 2).
// Idempotent : ADD COLUMN IF NOT EXISTS + backfill uniquement des lignes sans propriétaire.
async function migrateOwnershipAndVisibility() {
  for (const table of ['voyages', 'photos', 'addresses', 'lieux']) {
    await pool.query(`ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id)`)
    await pool.query(`ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS visibility TEXT NOT NULL DEFAULT 'public'`)
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_${table}_user_id ON ${table}(user_id)`)
  }

  // Tout le contenu historique (créé avant la Phase 2) appartenait à l'unique admin.
  const { rows } = await pool.query<{ id: number }>("SELECT id FROM users WHERE is_admin = TRUE ORDER BY id LIMIT 1")
  const originalOwnerId = rows[0]?.id
  if (!originalOwnerId) return

  for (const table of ['voyages', 'photos', 'addresses', 'lieux']) {
    await pool.query(`UPDATE ${table} SET user_id = $1 WHERE user_id IS NULL`, [originalOwnerId])
  }
}

// Migration ponctuelle : bascule le compte admin historique (variables d'env)
// vers la table `users`. Idempotent — ne fait rien si des utilisateurs existent déjà.
async function seedAdminUser() {
  const { rows } = await pool.query<{ count: string }>('SELECT COUNT(*) FROM users')
  if (Number(rows[0]?.count ?? 0) > 0) return

  const adminUsername = process.env.ADMIN_USERNAME
  const adminPassword = process.env.ADMIN_PASSWORD
  if (!adminUsername || !adminPassword) return

  const passwordHash = await bcrypt.hash(adminPassword, 10)
  await pool.query(
    'INSERT INTO users (username, password_hash, is_admin) VALUES ($1, $2, TRUE) ON CONFLICT (username) DO NOTHING',
    [adminUsername, passwordHash]
  )
  console.log(`✅ Compte admin initial créé pour "${adminUsername}" (ADMIN_USERNAME/ADMIN_PASSWORD peuvent être retirés après cette étape)`)
}

// La bio affichée sur le profil était jusqu'ici un texte codé en dur dans le frontend
// (HomeBio.vue), pas une donnée en base. Migration ponctuelle : la reprendre comme valeur
// initiale de `users.bio` pour l'admin historique, pour que son profil ne s'affiche pas vide
// après le passage à une bio par utilisateur. Idempotent — ne touche que si bio est NULL.
async function seedAdminBio() {
  const legacyBio =
    "J'ai créé ce site pour y exposer mes photos, mes voyages et mes bonnes adresses. Si vous avez envie de voyager, je propose quelques recommandations de lieux où voyager, et des photos pour vous convaincre. Si vous êtes en voyage et voulez profiter d'une bonne adresse, j'y expose aussi mes adresses préférées."
  await pool.query(
    `UPDATE users SET bio = $1 WHERE is_admin = TRUE AND bio IS NULL`,
    [legacyBio]
  )
}

if (!process.env.RESEND_API_KEY) {
  console.warn('⚠️  RESEND_API_KEY absente : les emails de confirmation d\'inscription seront loggués en console au lieu d\'être envoyés.')
}

initDb().then(() => {
  app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`)
  })
  // En arrière-plan : copies des photos des défis déjà tirés, purge des retraits échus.
  void backfillChallengeSnapshots().then(() => purgeExpiredChallengePhotos())
  // Fins de premium, rappels et suppressions (cf. lib/plans.ts) : au démarrage puis toutes les heures
  // (le serveur peut être en veille : chaque consultation de l'offre d'un compte l'applique aussi).
  void runPremiumLifecycle()
  setInterval(() => void runPremiumLifecycle(), 3600 * 1000)
  // Rappel quotidien du défi sur le téléphone (lib/challengeReminder.ts) : à partir de 10h, vérifié
  // au démarrage puis toutes les 5 minutes.
  void runDailyChallengeReminder()
  setInterval(() => void runDailyChallengeReminder(), 5 * 60 * 1000)
  // Vitrines au-delà de la limite de l'offre (limite abaissée de 50 / 100 à 24 / 48 photos) : excédent
  // retiré une fois au démarrage (sans effet ensuite, la limite est vérifiée à chaque ajout).
  void trimFeaturedPhotos().then((count) => count && console.log(`Vitrine : ${count} photo(s) au-delà de la limite retirée(s)`))
  // Stockage réel de chaque compte (lib/storageUsage.ts) : au démarrage puis toutes les heures.
  void refreshStoredBytes()
  setInterval(() => void refreshStoredBytes(), 3600 * 1000)
})
