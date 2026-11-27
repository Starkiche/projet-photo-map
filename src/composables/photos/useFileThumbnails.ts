import { shallowReactive } from 'vue'

// Miniatures des fichiers choisis avant l'envoi (UploadFilesGrid.vue). Afficher les photos d'origine
// telles quelles (URL.createObjectURL) faisait décoder chaque image en pleine résolution (12 Mpx ≈
// 50 Mo en mémoire chacune) : avec quelques centaines de photos, la fenêtre ramait voire plantait sur
// téléphone. Ici chaque photo est réduite à `THUMB_SIDE` px de large, deux à la fois, seulement quand
// sa tuile approche de l'écran ; l'image décodée est libérée aussitôt, seul un petit JPEG reste.
const THUMB_SIDE = 320
const CONCURRENCY = 2

const canvasToBlob = (canvas: HTMLCanvasElement) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.75))

// null : le navigateur ne sait pas décoder ce fichier (ex : HEIC hors Safari) → icône à la place.
async function makeThumbnail(file: File): Promise<string | null> {
  if (typeof createImageBitmap !== 'function') return null
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image', resizeWidth: THUMB_SIDE, resizeQuality: 'medium' })
  } catch {
    return null
  }
  try {
    // Certains navigateurs ignorent `resizeWidth` : on réduit de toute façon au dessin.
    const scale = Math.min(1, THUMB_SIDE / bitmap.width)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await canvasToBlob(canvas)
    return blob ? URL.createObjectURL(blob) : null
  } catch {
    return null
  } finally {
    bitmap.close()
  }
}

export type FileThumbnails = ReturnType<typeof useFileThumbnails>

export function useFileThumbnails() {
  // undefined : pas encore prête ; null : impossible (icône).
  const urls = shallowReactive(new Map<File, string | null>())
  const queue: File[] = []
  const wanted = new Set<File>()
  let running = 0
  let disposed = false

  const pump = () => {
    while (!disposed && running < CONCURRENCY && queue.length) {
      const file = queue.shift()!
      running++
      void makeThumbnail(file)
        .then((url) => {
          // Retiré de la sélection (ou fenêtre fermée) pendant la fabrication.
          if (disposed || !wanted.has(file)) {
            if (url) URL.revokeObjectURL(url)
            return
          }
          urls.set(file, url)
        })
        .finally(() => {
          running--
          pump()
        })
    }
  }

  // Tuile proche de l'écran : miniature demandée (photos seulement).
  const request = (file: File) => {
    if (disposed || wanted.has(file) || !file.type.startsWith('image/')) return
    wanted.add(file)
    queue.push(file)
    pump()
  }

  // Tuile repartie hors de l'écran avant son tour : on ne la fabrique pas (défilement rapide).
  const postpone = (file: File) => {
    const index = queue.indexOf(file)
    if (index === -1) return
    queue.splice(index, 1)
    wanted.delete(file)
  }

  // Fichier retiré de la sélection.
  const release = (file: File) => {
    postpone(file)
    wanted.delete(file)
    const url = urls.get(file)
    if (url) URL.revokeObjectURL(url)
    urls.delete(file)
  }

  // Sélection vidée (« Tout retirer ») : tout est libéré, la suite reste utilisable. Les miniatures en
  // cours de fabrication sont jetées à leur arrivée (plus dans `wanted`).
  const releaseAll = () => {
    queue.length = 0
    wanted.clear()
    urls.forEach((url) => url && URL.revokeObjectURL(url))
    urls.clear()
  }

  const dispose = () => {
    disposed = true
    releaseAll()
  }

  return { urls, request, postpone, release, releaseAll, dispose }
}
