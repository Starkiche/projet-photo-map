// Vidéo retouchée (éditeur de photo en mode vidéo, ModalPhotoEditor.vue) : chaque image de la vidéo
// d'origine passe par le même rendu que l'aperçu (photoEditRenderer.ts : recadrage, rotation, miroir,
// réglages, filtre), sur le passage gardé (découpe), avec ou sans le son. Réencodée en MP4 H.264
// (Mediabunny / WebCodecs), comme à l'envoi d'une vidéo (videoCompression.ts).
import {
  ALL_FORMATS,
  BlobSource,
  BufferTarget,
  Conversion,
  Input,
  Mp4OutputFormat,
  Output,
  Quality,
  canEncodeAudio
} from 'mediabunny'
import { PhotoEditRenderer } from './photoEditRenderer'
import { outputSize, renderParams, type IPhotoEditSettings } from './photoEditTypes'

const MAX_SIDE = 1280
const VIDEO_BITRATE = 2_500_000
const AUDIO_BITRATE = 128_000
const MAX_FRAME_RATE = 30

export interface IEditedVideo {
  video: Blob
  poster: Blob
  width: number
  height: number
  duration: number
}

// Dimensions finales : le cadrage, plafonné à 1280 px (côtés pairs, exigés par l'encodeur H.264).
export const editedVideoSize = (settings: IPhotoEditSettings, srcW: number, srcH: number) => {
  const out = outputSize(settings, srcW, srcH)
  const scale = Math.min(1, MAX_SIDE / Math.max(out.width, out.height))
  const even = (n: number) => Math.max(2, Math.round((n * scale) / 2) * 2)
  return { width: even(out.width), height: even(out.height) }
}

const canvasToJpeg = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('aperçu'))), 'image/jpeg', 0.88))

export const exportEditedVideo = async (
  source: Blob,
  settings: IPhotoEditSettings,
  srcW: number,
  srcH: number,
  onProgress?: (progress: number) => void
): Promise<IEditedVideo> => {
  const { width, height } = editedVideoSize(settings, srcW, srcH)
  const params = renderParams(settings)

  // Image d'origine (rotation de la vidéo appliquée) → rendu retouché.
  const frameCanvas = document.createElement('canvas')
  const frameContext = frameCanvas.getContext('2d')!
  const outCanvas = document.createElement('canvas')
  const renderer = new PhotoEditRenderer(outCanvas, { preserveDrawingBuffer: true })
  const posterCanvas = document.createElement('canvas')
  let posterTaken = false

  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(source) })
  const target = new BufferTarget()
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target })
  const audioCodec = (await canEncodeAudio('aac')) ? 'aac' : 'opus'
  try {
    const conversion = await Conversion.init({
      input,
      output,
      tracks: 'primary',
      ...(settings.trim && { trim: { start: settings.trim.start, end: settings.trim.end } }),
      video: {
        codec: 'avc',
        frameRate: MAX_FRAME_RATE,
        quality: new Quality({ bitrate: VIDEO_BITRATE }),
        forceTranscode: true,
        processedWidth: width,
        processedHeight: height,
        process: (sample) => {
          if (frameCanvas.width !== sample.displayWidth) frameCanvas.width = sample.displayWidth
          if (frameCanvas.height !== sample.displayHeight) frameCanvas.height = sample.displayHeight
          sample.draw(frameContext, 0, 0)
          renderer.setSource(frameCanvas, frameCanvas.width, frameCanvas.height)
          renderer.render(settings, width, height, { params })
          // Image d'aperçu : la première image de la vidéo retouchée.
          if (!posterTaken) {
            posterCanvas.width = width
            posterCanvas.height = height
            posterCanvas.getContext('2d')!.drawImage(outCanvas, 0, 0)
            posterTaken = true
          }
          return outCanvas
        }
      },
      audio: settings.muted ? { discard: true } : { codec: audioCodec, quality: new Quality({ bitrate: AUDIO_BITRATE }) },
      tags: {},
      showWarnings: false
    })
    if (!conversion.isValid) throw new Error('Cette vidéo ne peut pas être retouchée dans ce navigateur.')
    conversion.onProgress = (progress) => onProgress?.(progress)
    await conversion.execute()
  } finally {
    renderer.dispose()
  }
  if (!target.buffer || !posterTaken) throw new Error('Vidéo retouchée vide')
  const duration = settings.trim ? settings.trim.end - settings.trim.start : await new Input({ formats: ALL_FORMATS, source: new BlobSource(source) }).computeDuration()
  return {
    video: new Blob([target.buffer], { type: 'video/mp4' }),
    poster: await canvasToJpeg(posterCanvas),
    width,
    height,
    duration: Math.round(duration * 10) / 10
  }
}

// Aperçu de la vidéo d'origine (« Rétablir l'original ») : sa première image, sans retouche.
export const originalPoster = async (video: HTMLVideoElement): Promise<Blob> => {
  await new Promise<void>((resolve) => {
    if (video.currentTime === 0 && video.readyState >= 2) return resolve()
    video.addEventListener('seeked', () => resolve(), { once: true })
    video.currentTime = 0
  })
  const scale = Math.min(1, MAX_SIDE / Math.max(video.videoWidth, video.videoHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(video.videoWidth * scale)
  canvas.height = Math.round(video.videoHeight * scale)
  canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height)
  return canvasToJpeg(canvas)
}
