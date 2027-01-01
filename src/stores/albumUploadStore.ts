import { keepScreenAwake } from '@/helpers/wakeLock.helper'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

// Envoi des photos d'un album en cours de création (useCreateVoyage.ts) : il continue quand on quitte
// la page de création. Progression affichée partout dans l'appli (AlbumUploadSnackbar.vue), et
// avertissement si on ferme l'onglet avant la fin (les photos restantes ne partiraient pas).
// Sert aussi à la suppression de plusieurs photos (`kind: 'delete'`, ModalDeletePhotos.vue) : le
// modal refermé pendant la suppression, la progression passe dans la barre du bas.

export interface IAlbumUpload {
  key: number
  title: string
  // Connus une fois l'album créé (1er lot envoyé).
  folder?: string
  uploaded: number
  total: number
  failed: number
  status: 'uploading' | 'done'
  // Suppression de photos (`uploaded` = photos supprimées) plutôt qu'un envoi ; `video` : envoi de
  // vidéos (préparées une par une dans le navigateur, cf. useAddVideosToVoyage.ts).
  kind?: 'upload' | 'delete' | 'video'
  // Étape en cours, affichée à la place du compteur (« Préparation de la vidéo 1 / 2… 45 % »).
  detail?: string
  // Affiché ailleurs (modal d'ajout de photos ouvert) : pas dans la barre du bas.
  hidden?: boolean
  // « Arrêter l'envoi » (barre du bas) ; `stopping` : demandé, fin du lot en cours ; `stopped` : arrêté.
  cancel?: () => void
  stopping?: boolean
  stopped?: boolean
}

// `detail` pendant une coupure : l'envoi reprend seul au retour du réseau.
export const WAITING_FOR_NETWORK = 'En attente de connexion…'

let nextKey = 1

export const useAlbumUploadStore = defineStore('albumUpload', () => {
  const uploads = ref<IAlbumUpload[]>([])

  const isUploading = computed(() => uploads.value.some((u) => u.status === 'uploading'))

  const onBeforeUnload = (event: BeforeUnloadEvent) => {
    event.preventDefault()
    // Ancien navigateurs : message (non affiché par les récents, qui montrent le leur).
    event.returnValue = ''
  }
  // Écran gardé allumé pendant un envoi (photos ou vidéos) : en veille, le téléphone l'interromprait.
  let releaseScreen: (() => void) | null = null
  const syncScreenAwake = () => {
    const sending = uploads.value.some((u) => u.status === 'uploading' && u.kind !== 'delete')
    if (sending) releaseScreen ??= keepScreenAwake()
    else {
      releaseScreen?.()
      releaseScreen = null
    }
  }
  const syncUnloadGuard = () => {
    window.removeEventListener('beforeunload', onBeforeUnload)
    if (isUploading.value) window.addEventListener('beforeunload', onBeforeUnload)
    syncScreenAwake()
  }

  const start = (title: string, total: number, extra: Partial<Pick<IAlbumUpload, 'folder' | 'hidden' | 'cancel' | 'kind'>> = {}): number => {
    const key = nextKey++
    uploads.value = [...uploads.value, { key, title, uploaded: 0, total, failed: 0, status: 'uploading', ...extra }]
    syncUnloadGuard()
    return key
  }

  const update = (key: number, patch: Partial<Omit<IAlbumUpload, 'key'>>) => {
    uploads.value = uploads.value.map((u) => (u.key === key ? { ...u, ...patch } : u))
    syncUnloadGuard()
  }

  const finish = (key: number) => update(key, { status: 'done' })

  const stop = (key: number) => {
    const upload = uploads.value.find((u) => u.key === key)
    if (!upload?.cancel || upload.stopping) return
    upload.cancel()
    update(key, { stopping: true })
  }

  const dismiss = (key: number) => {
    uploads.value = uploads.value.filter((u) => u.key !== key)
    syncUnloadGuard()
  }

  return { uploads, isUploading, start, update, finish, stop, dismiss }
})
