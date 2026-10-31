// Version d'affichage d'une photo, fabriquée dans le navigateur avant l'envoi direct vers R2
// (composables/voyages/albumPhotoUpload.ts) : grand côté ramené à `maxSide` (selon l'offre), WebP
// qualité 82 comme le faisait le serveur. Orientation EXIF appliquée au décodage.
export interface DisplayImage {
  blob: Blob
  width: number
  height: number
  type: 'image/webp' | 'image/jpeg'
}

const canvasToBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))

// Lève une erreur si le navigateur ne sait pas décoder le fichier (ex : HEIC hors Safari) : la photo
// passe alors par l'envoi classique, traité par le serveur.
export async function resizeForDisplay(file: File, maxSide: number): Promise<DisplayImage> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  try {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))

    // Réduction par moitiés successives puis dernière étape à la taille voulue : un seul passage
    // d'une très grande image vers une petite donne un rendu crénelé dans certains navigateurs.
    let source: CanvasImageSource = bitmap
    let sw = bitmap.width
    let sh = bitmap.height
    while (sw / 2 >= width && sh / 2 >= height) {
      const step = document.createElement('canvas')
      step.width = Math.round(sw / 2)
      step.height = Math.round(sh / 2)
      const ctx = step.getContext('2d')!
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(source, 0, 0, step.width, step.height)
      source = step
      sw = step.width
      sh = step.height
    }
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(source, 0, 0, width, height)

    // Navigateur sans encodeur WebP (anciens Safari : toBlob renvoie alors du PNG) : JPEG.
    const webp = await canvasToBlob(canvas, 'image/webp', 0.82)
    if (webp && webp.type === 'image/webp') {
      return { blob: webp, width, height, type: 'image/webp' }
    }
    const jpeg = await canvasToBlob(canvas, 'image/jpeg', 0.85)
    if (!jpeg) {
      throw new Error('Encodage de la photo impossible')
    }
    return { blob: jpeg, width, height, type: 'image/jpeg' }
  } finally {
    bitmap.close()
  }
}
