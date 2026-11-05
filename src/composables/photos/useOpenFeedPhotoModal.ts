import type { IPhoto } from '@/interfaces/IPhoto'
import type { IFeedPhoto } from '@/services/feedService'
import { loadPhotosFromFolder } from '@/services/photosService'
import useModalStore from '@/stores/modalStore'
import { useLoaderStore } from '@/stores/loaderStore'
import { useAuthStore } from '@/stores/authStore'
import ModalOpenPhoto from '@/views/mainPicturesPage/components/ModalOpenPhoto.vue'

// `IFeedPhoto` (fil d'actualité, recherche par tag) n'a pas tous les champs d'un `IPhoto`
// (coordonnées, EXIF...) — utilisé seulement en dernier recours si la vraie photo ne peut pas être
// récupérée, pour que le clic ne reste jamais sans effet. `publicId` synthétique (seul le segment
// dossier compte, lu par `photoFolderOf` dans PhotoInfo.vue à défaut d'`albumFolder`) pour que "Accéder à
// l'album" résolve au moins le bon dossier.
function buildFallbackPhoto(photo: IFeedPhoto): IPhoto {
  return {
    id: photo.id,
    dbId: photo.dbId,
    title: photo.title,
    thumb: photo.thumb,
    full: photo.full,
    url: photo.url,
    type: 'image',
    latitude: 0,
    longitude: 0,
    size: 0,
    date: '',
    publicId: `photos/voyages/${photo.folder}/feed`,
    isDisplayedOnHomePage: true,
    isMain: false,
    cameraModel: '',
    largeurPX: 0,
    longueurPX: 0,
    tags: photo.tags
  }
}

// Dossier (album) d'une photo : albumFolder, sinon le segment dossier de son publicId
// (« photos/voyages/<dossier>/… »).
const photoFolder = (photo: IPhoto): string | undefined => photo.albumFolder ?? photo.publicId?.split('/')[2]

function findPhotoIndex(photos: IPhoto[], photo: IFeedPhoto): number {
  const byDbId = photos.findIndex((p) => p.dbId === photo.dbId)
  return byDbId !== -1 ? byDbId : photos.findIndex((p) => p.id === photo.id)
}

// Ouvre la photo d'un fil (fil d'actualité, recherche par tag) avec la même carte/détails EXIF que
// dans l'album (va chercher les vraies photos via `loadPhotosFromFolder` plutôt que de se contenter
// du sous-ensemble de champs que le fil connaît déjà), sans quitter la page courante. `readOnly`
// masque les actions de gestion propriétaire (modifier/supprimer/couverture/tags — gérer une photo
// se fait depuis l'album, pas depuis un post du fil) et force l'affichage de "Accéder à l'album".
//
// `carousel` (par défaut vrai) détermine ce que précédent/suivant parcourent :
// - vrai (fil d'actualité) : tout l'album, comme si on l'ouvrait depuis son détail — cohérent, la
//   photo appartient à CET album précis dans ce contexte.
// - faux (recherche par tag) : rien à parcourir. Les résultats d'une recherche par tag viennent
//   d'albums différents ; parcourir "l'album entier" y montrerait des photos qui n'ont rien à voir
//   avec la recherche en cours (bug réel signalé par l'utilisateur). Un seul élément dans `photos`
//   désactive naturellement précédent/suivant (`hasNext`/`hasPrevious` dans ModalOpenPhoto.vue
//   requièrent déjà `currentIndex < photos.length - 1`), sans avoir besoin de `singlePicture` (qui
//   masquerait aussi tout le panneau de détails en desktop — bug déjà rencontré et corrigé une fois).
export const useOpenFeedPhotoModal = () => {
  const modalStore = useModalStore()
  const loaderStore = useLoaderStore()
  const authStore = useAuthStore()

  const openFeedPhotoModal = async (photo: IFeedPhoto, isOwn: boolean, options?: { carousel?: boolean }) => {
    const carousel = options?.carousel ?? true
    loaderStore.show()
    let photos: IPhoto[] = [buildFallbackPhoto(photo)]
    let startIndex = 0
    try {
      const folderPhotos = await loadPhotosFromFolder(photo.folder)
      const index = findPhotoIndex(folderPhotos, photo)
      if (index !== -1) {
        photos = carousel ? folderPhotos : [folderPhotos[index]!]
        startIndex = carousel ? index : 0
      }
    } catch {
      // Repli silencieux sur la version allégée ci-dessus — le clic ne doit jamais rester sans effet.
    } finally {
      loaderStore.hide()
    }
    modalStore.open({
      component: ModalOpenPhoto,
      componentProps: {
        photos,
        startIndex,
        readOnly: true,
        isOwnContent: isOwn,
        discover: true,
        owner: { username: photo.ownerUsername, displayName: photo.ownerDisplayName, avatarUrl: photo.ownerAvatarUrl }
      }
    })
  }

  // Ouvre une photo parmi une liste de résultats (recherche par thème) : précédent / suivant
  // parcourent les RÉSULTATS, dans l'ordre affiché (pas l'album de la photo).
  // Ouverture immédiate, sans écran de chargement, avec ce que la page connaît déjà (image, titre,
  // tags) ; les vraies photos (détails, carte, EXIF) arrivent ensuite en arrière-plan — chaque album
  // concerné chargé une seule fois, en parallèle — et remplacent les versions allégées dans la
  // modale encore ouverte (même ordre, même nombre : la photo affichée ne change pas).
  const openFeedPhotoList = async (list: IFeedPhoto[], index: number) => {
    // Propriétaire de chaque résultat (affiché dans le détail : les vignettes ne le montrent pas),
    // retrouvé par identifiant en base, sinon par dossier + numéro de photo.
    const ownerKey = (photo: { dbId?: number; id: number }, folder?: string) => (photo.dbId ? `db:${photo.dbId}` : `${folder}:${photo.id}`)
    const owners = new Map<string, { username: string; displayName?: string; avatarUrl?: string }>()
    for (const photo of list) {
      const owner = { username: photo.ownerUsername, displayName: photo.ownerDisplayName, avatarUrl: photo.ownerAvatarUrl }
      owners.set(ownerKey(photo, photo.folder), owner)
      owners.set(`${photo.folder}:${photo.id}`, owner)
    }
    const ownerOf = (photo: IPhoto) => owners.get(ownerKey(photo, photoFolder(photo))) ?? owners.get(`${photoFolder(photo)}:${photo.id}`)

    modalStore.open({
      component: ModalOpenPhoto,
      componentProps: {
        photos: list.map(buildFallbackPhoto),
        startIndex: index,
        readOnly: true,
        isOwnContent: false,
        // Ses propres photos parmi les résultats : pas de « Signaler » (le serveur le refuse).
        isOwnPhoto: (photo: IPhoto) => !!authStore.currentUsername && ownerOf(photo)?.username === authStore.currentUsername,
        ownerOf,
        discover: true
      }
    })
    const modalId = modalStore.state.id

    const folders = [...new Set(list.map((p) => p.folder))]
    const loaded = await Promise.allSettled(folders.map((folder) => loadPhotosFromFolder(folder)))
    const byFolder = new Map<string, IPhoto[]>()
    loaded.forEach((result, i) => {
      if (result.status === 'fulfilled') byFolder.set(folders[i]!, result.value)
    })
    const photos = list.map((photo) => {
      const folderPhotos = byFolder.get(photo.folder)
      const found = folderPhotos ? folderPhotos[findPhotoIndex(folderPhotos, photo)] : undefined
      return found ?? buildFallbackPhoto(photo)
    })
    // Toujours la même modale (pas fermée ni remplacée entre-temps) : on complète ses photos.
    if (modalStore.state.id === modalId && modalStore.state.componentProps) {
      modalStore.state.componentProps.photos = photos
    }
  }

  return { openFeedPhotoModal, openFeedPhotoList }
}
