<template>
  <!-- Bloc « globe » de /bienvenue (inspiré de la page d'accueil de Cloudflare) : le haut d'un grand
       globe vert, continents en points serrés, qui tourne lentement ; des vignettes de photos sont
       posées sur des villes du monde et apparaissent / disparaissent avec la rotation. Toute la
       largeur de l'écran : le bandeau sort de la colonne de la page (cf. `bleed`). -->
  <div ref="bandRef" class="globe-anim" :style="bleed" aria-hidden="true">
    <!-- Trois calques : seul celui des terres est redessiné à chaque image ; le fond (halo, océan,
         liseré) et le relief ne changent pas avec la rotation, ils sont dessinés une fois. -->
    <canvas ref="backRef" class="globe-anim__canvas" />
    <canvas ref="canvasRef" class="globe-anim__canvas" />
    <canvas ref="shadeRef" class="globe-anim__canvas" />
    <div
      v-for="(place, i) in places"
      :key="place.name"
      :ref="(el) => (markerEls[i] = el as HTMLElement | null)"
      class="globe-anim__marker"
    >
      <span class="globe-anim__thumb" :style="{ '--thumb-bg': place.gradient }">
        <img v-if="place.photo" :src="place.photo" alt="" />
        <v-icon v-else :icon="place.icon" class="globe-anim__thumb-icon" />
      </span>
      <span class="globe-anim__dot" />
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  mdiBeach,
  mdiCityVariantOutline,
  mdiFerry,
  mdiImageFilterHdr,
  mdiPalmTree,
  mdiPineTree,
  mdiSnowflake,
  mdiTempleBuddhistOutline,
  mdiTempleHinduOutline,
  mdiTent
} from '@mdi/js'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useTheme } from 'vuetify'
import { GLOBE_LAND } from './globeLand'
import { PALETTE, paletteRgba } from '@/assets/styles/palette'

// --- Vignettes : miniatures carrées 128 px (assets/images/globe_animation_thumbs, une par ville),
// réparties au hasard à chaque visite. Moins de photos que de villes : elles reviennent. Aucune
// photo : vignette dégradée + icône. ---
const photoFiles = import.meta.glob<string>('@/assets/images/globe_animation_thumbs/*.jpg', {
  eager: true,
  import: 'default'
})
const shuffle = <T,>(list: T[]) => {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j]!, copy[i]!]
  }
  return copy
}
const photos = shuffle(Object.values(photoFiles))

// Fonds des vignettes sans photo.
const GRADIENTS = {
  city: `linear-gradient(135deg,${PALETTE.pmLavender},${PALETTE.pmLavender})`,
  sea: `linear-gradient(135deg,${PALETTE.pmLeaf},${PALETTE.pmWater})`,
  sun: `linear-gradient(135deg,${PALETTE.pmGoldLight},${PALETTE.pmRose})`,
  mount: `linear-gradient(135deg,${PALETTE.pmWater},${PALETTE.pmSky})`,
  green: `linear-gradient(135deg,${PALETTE.pmLime},${PALETTE.pmLeaf})`,
  pink: `linear-gradient(135deg,${PALETTE.pmRose},${PALETTE.pmCream})`,
  ice: `linear-gradient(135deg,${PALETTE.pmLavender},${PALETTE.pmWater})`
}

// 29 villes entre 23° et 68° N : la seule partie du globe visible dans le bandeau.
const PLACES: { name: string; lat: number; lon: number; icon: string; gradient: string }[] = [
  { name: 'Paris', lat: 48.86, lon: 2.35, icon: mdiCityVariantOutline, gradient: GRADIENTS.city },
  { name: 'Lofoten', lat: 68.2, lon: 14.2, icon: mdiImageFilterHdr, gradient: GRADIENTS.ice },
  { name: 'Reykjavik', lat: 64.15, lon: -21.94, icon: mdiSnowflake, gradient: GRADIENTS.ice },
  { name: 'Édimbourg', lat: 55.95, lon: -3.19, icon: mdiCityVariantOutline, gradient: GRADIENTS.pink },
  { name: 'Lisbonne', lat: 38.72, lon: -9.14, icon: mdiFerry, gradient: GRADIENTS.sun },
  { name: 'Marrakech', lat: 31.63, lon: -8, icon: mdiPalmTree, gradient: GRADIENTS.sun },
  { name: 'Rome', lat: 41.9, lon: 12.5, icon: mdiCityVariantOutline, gradient: GRADIENTS.pink },
  { name: 'Istanbul', lat: 41.01, lon: 28.98, icon: mdiTempleHinduOutline, gradient: GRADIENTS.pink },
  { name: 'Le Caire', lat: 30.04, lon: 31.24, icon: mdiTent, gradient: GRADIENTS.sun },
  { name: 'Moscou', lat: 55.75, lon: 37.6, icon: mdiCityVariantOutline, gradient: GRADIENTS.city },
  { name: 'Samarcande', lat: 39.65, lon: 66.96, icon: mdiTempleHinduOutline, gradient: GRADIENTS.sun },
  { name: 'Katmandou', lat: 27.72, lon: 85.32, icon: mdiImageFilterHdr, gradient: GRADIENTS.mount },
  { name: 'Pékin', lat: 39.9, lon: 116.4, icon: mdiTempleBuddhistOutline, gradient: GRADIENTS.pink },
  { name: 'Séoul', lat: 37.57, lon: 126.98, icon: mdiCityVariantOutline, gradient: GRADIENTS.city },
  { name: 'Tokyo', lat: 35.68, lon: 139.69, icon: mdiTempleBuddhistOutline, gradient: GRADIENTS.pink },
  { name: 'Vancouver', lat: 49.28, lon: -123.12, icon: mdiPineTree, gradient: GRADIENTS.green },
  { name: 'Banff', lat: 51.18, lon: -115.57, icon: mdiImageFilterHdr, gradient: GRADIENTS.mount },
  { name: 'San Francisco', lat: 37.77, lon: -122.42, icon: mdiCityVariantOutline, gradient: GRADIENTS.sun },
  { name: 'Grand Canyon', lat: 36.1, lon: -112.1, icon: mdiTent, gradient: GRADIENTS.sun },
  { name: 'La Nouvelle-Orléans', lat: 29.95, lon: -90.07, icon: mdiCityVariantOutline, gradient: GRADIENTS.city },
  { name: 'New York', lat: 40.71, lon: -74, icon: mdiCityVariantOutline, gradient: GRADIENTS.city },
  { name: 'Montréal', lat: 45.5, lon: -73.57, icon: mdiPineTree, gradient: GRADIENTS.green },
  { name: 'La Havane', lat: 23.13, lon: -82.38, icon: mdiBeach, gradient: GRADIENTS.sea },
  { name: 'Cappadoce', lat: 38.64, lon: 34.83, icon: mdiImageFilterHdr, gradient: GRADIENTS.sun },
  { name: 'Kyoto', lat: 35.01, lon: 135.77, icon: mdiTempleBuddhistOutline, gradient: GRADIENTS.pink },
  { name: 'Shanghai', lat: 31.23, lon: 121.47, icon: mdiCityVariantOutline, gradient: GRADIENTS.city },
  { name: 'Yellowstone', lat: 44.43, lon: -110.59, icon: mdiPineTree, gradient: GRADIENTS.green },
  { name: 'Los Angeles', lat: 34.05, lon: -118.24, icon: mdiPalmTree, gradient: GRADIENTS.sun },
  { name: 'Québec', lat: 46.81, lon: -71.21, icon: mdiSnowflake, gradient: GRADIENTS.ice }
]
const places = PLACES.map((place, i) => ({ ...place, photo: photos.length ? photos[i % photos.length] : undefined }))

// --- Terres (décodées une fois) : pour chaque contour, sin/cos de la latitude et longitude, en
// radians, pour ne refaire que la rotation à chaque image. ---
interface ILandRing {
  sinLat: Float32Array
  cosLat: Float32Array
  lon: Float32Array
}
const decodeLand = (): ILandRing[] =>
  GLOBE_LAND.split(';').map((ring) => {
    const values = ring.split(',').map(Number)
    const count = values.length / 2
    const sinLat = new Float32Array(count)
    const cosLat = new Float32Array(count)
    const lon = new Float32Array(count)
    let x = 0
    let y = 0
    for (let i = 0; i < count; i++) {
      x += values[i * 2]!
      y += values[i * 2 + 1]!
      const lat = (y / 10) * (Math.PI / 180)
      sinLat[i] = Math.sin(lat)
      cosLat[i] = Math.cos(lat)
      lon[i] = (x / 10) * (Math.PI / 180)
    }
    return { sinLat, cosLat, lon }
  })
const toRad = Math.PI / 180

const bandRef = ref<HTMLElement>()
const backRef = ref<HTMLCanvasElement>()
const canvasRef = ref<HTMLCanvasElement>()
const shadeRef = ref<HTMLCanvasElement>()
const markerEls: (HTMLElement | null)[] = []
const bleed = ref<Record<string, string>>({})
const theme = useTheme()

// Rotation en degrés par seconde. Globe vu de face (équateur au centre) : le bandeau montre son
// haut, de ~25° N jusqu'au pôle — Amérique du Nord, Europe, Afrique du Nord, Asie.
const SPEED = 4
const TILT = 0
let rotation = -20
let lastTime = 0
let frame = 0
let running = false
let width = 0
let height = 0
let dpr = 1
let landDpr = 1
let land: ILandRing[] = []
// Projection du contour en cours (réutilisée d'un contour et d'une image à l'autre).
let px = new Float32Array(0)
let py = new Float32Array(0)
let pz = new Float32Array(0)

const hexToRgb = (hex: string) => {
  const v = parseInt(hex.replace('#', ''), 16)
  return `${(v >> 16) & 255}, ${(v >> 8) & 255}, ${v & 255}`
}

// Globe : rayon et centre selon la largeur, seul le haut dépasse dans le bandeau.
const geometry = () => {
  const radius = width < 700 ? width * 0.95 : Math.min(width * 0.5, 900)
  return { radius, cx: width / 2, cy: 36 + radius }
}

// Bas du bandeau fondu dans la page : on efface progressivement le calque (au lieu d'un
// `mask-image` sur tout le bloc, qui obligeait le navigateur à recomposer le masque à chaque image).
const FADE_FROM = 0.78
const fadeBottom = (ctx: CanvasRenderingContext2D) => {
  const fade = ctx.createLinearGradient(0, height * FADE_FROM, 0, height)
  fade.addColorStop(0, paletteRgba('pmBlack', 0))
  fade.addColorStop(1, paletteRgba('pmBlack', 1))
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fillStyle = fade
  ctx.fillRect(0, height * FADE_FROM, width, height * (1 - FADE_FROM))
  ctx.globalCompositeOperation = 'source-over'
}

// Calques fixes (redessinés seulement au redimensionnement) : dessous, halo + océan + liseré ;
// dessus, le relief (le globe pâlit vers son bord, comme une sphère éclairée de face).
const drawStatic = () => {
  const back = backRef.value?.getContext('2d')
  const shade = shadeRef.value?.getContext('2d')
  if (!back || !shade) return
  const { radius, cx, cy } = geometry()
  const rgb = hexToRgb(String(theme.current.value.colors.primary))

  back.setTransform(dpr, 0, 0, dpr, 0, 0)
  back.clearRect(0, 0, width, height)
  const halo = back.createRadialGradient(cx, cy, radius * 0.98, cx, cy, radius * 1.06)
  halo.addColorStop(0, `rgba(${rgb}, 0.12)`)
  halo.addColorStop(1, `rgba(${rgb}, 0)`)
  back.fillStyle = halo
  back.beginPath()
  back.arc(cx, cy, radius * 1.06, 0, Math.PI * 2)
  back.fill()
  const ocean = back.createRadialGradient(cx, cy - radius * 0.6, radius * 0.1, cx, cy, radius)
  ocean.addColorStop(0, `rgba(${rgb}, 0.03)`)
  ocean.addColorStop(1, `rgba(${rgb}, 0.1)`)
  back.fillStyle = PALETTE.pmWhite
  back.beginPath()
  back.arc(cx, cy, radius, 0, Math.PI * 2)
  back.fill()
  back.fillStyle = ocean
  back.fill()
  back.strokeStyle = `rgba(${rgb}, 0.35)`
  back.lineWidth = 1.2
  back.stroke()
  fadeBottom(back)

  shade.setTransform(dpr, 0, 0, dpr, 0, 0)
  shade.clearRect(0, 0, width, height)
  const light = shade.createRadialGradient(cx, cy, radius * 0.55, cx, cy, radius)
  light.addColorStop(0, paletteRgba('pmWhite', 0))
  light.addColorStop(1, paletteRgba('pmWhite', 0.5))
  shade.fillStyle = light
  shade.beginPath()
  shade.arc(cx, cy, radius, 0, Math.PI * 2)
  shade.fill()
  fadeBottom(shade)
}

// Valeurs déjà posées sur chaque vignette : on ne touche au style que si elles changent.
const markerState = places.map(() => ({ opacity: -1, transform: '', zIndex: '' }))

// Calque des terres, redessiné à chaque image (plus les vignettes).
const draw = () => {
  const canvas = canvasRef.value
  const ctx = canvas?.getContext('2d')
  if (!canvas || !ctx) return
  const { radius, cx, cy } = geometry()
  const rgb = hexToRgb(String(theme.current.value.colors.primary))
  ctx.setTransform(landDpr, 0, 0, landDpr, 0, 0)
  ctx.clearRect(0, 0, width, height)

  // Terres : contours projetés, remplis d'un seul aplat (frontières invisibles). Découpage à
  // l'horizon : un contour qui passe derrière le globe est coupé là où il franchit le bord, puis
  // suit ce bord jusqu'à son retour côté face (sinon des cordes traverseraient le disque).
  const sinT = Math.sin(TILT)
  const cosT = Math.cos(TILT)
  const rot = rotation * toRad
  const landPath = new Path2D()
  // Point du bord (z = 0) entre un point de face et un point de dos : angle à l'écran.
  const horizonAngle = (a: number, b: number) => {
    const t = pz[a]! / (pz[a]! - pz[b]!)
    const x = px[a]! + (px[b]! - px[a]!) * t
    const y = py[a]! + (py[b]! - py[a]!) * t
    return Math.atan2(-y, x)
  }
  for (const ring of land) {
    const n = ring.lon.length
    let first = -1
    for (let i = 0; i < n; i++) {
      const lon = ring.lon[i]! + rot
      const cosLon = Math.cos(lon)
      const sinLat = ring.sinLat[i]!
      const cosLat = ring.cosLat[i]!
      px[i] = cosLat * Math.sin(lon)
      py[i] = cosT * sinLat - sinT * cosLat * cosLon
      pz[i] = sinT * sinLat + cosT * cosLat * cosLon
      if (first === -1 && pz[i]! > 0) first = i
    }
    if (first === -1) continue
    landPath.moveTo(cx + radius * px[first]!, cy - radius * py[first]!)
    // Côté dos, on suit l'angle du contour autour du centre (tour par tour, sans saut de 2π) : au
    // retour côté face, le bord est longé dans le même sens et sur le même angle que le contour
    // caché. (Le plus court chemin se trompe pour les contours qui passent derrière le pôle.)
    let exitAngle = 0
    let lastAngle = 0
    let sweep = 0
    const turn = (to: number) => {
      let delta = to - lastAngle
      while (delta > Math.PI) delta -= Math.PI * 2
      while (delta < -Math.PI) delta += Math.PI * 2
      sweep += delta
      lastAngle = to
    }
    for (let k = 1; k <= n; k++) {
      const i = (first + k) % n
      const prev = (first + k - 1) % n
      const front = pz[i]! > 0
      const prevFront = pz[prev]! > 0
      if (front && prevFront) {
        landPath.lineTo(cx + radius * px[i]!, cy - radius * py[i]!)
      } else if (prevFront) {
        exitAngle = horizonAngle(prev, i)
        lastAngle = exitAngle
        sweep = 0
        landPath.lineTo(cx + radius * Math.cos(exitAngle), cy + radius * Math.sin(exitAngle))
        turn(Math.atan2(-py[i]!, px[i]!))
      } else if (front) {
        turn(horizonAngle(i, prev))
        landPath.arc(cx, cy, radius, exitAngle, exitAngle + sweep, sweep < 0)
        landPath.lineTo(cx + radius * px[i]!, cy - radius * py[i]!)
      } else {
        turn(Math.atan2(-py[i]!, px[i]!))
      }
    }
    landPath.closePath()
  }
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.clip()
  ctx.fillStyle = `rgb(${rgb})`
  ctx.fill(landPath)
  // Même couleur en contour : bouche les fins liserés entre pays voisins (frontières simplifiées
  // chacune de son côté).
  ctx.strokeStyle = `rgb(${rgb})`
  ctx.lineWidth = 1.2
  ctx.lineJoin = 'round'
  ctx.stroke(landPath)
  ctx.restore()
  fadeBottom(ctx)

  // Vignettes : placées au-dessus de leur ville, visibles seulement côté face (et pas trop au bord),
  // fondues comme le reste en bas du bandeau. Vignette cachée : ni déplacée ni recomposée
  // (`visibility: hidden`) tant qu'elle reste derrière le globe.
  places.forEach((place, i) => {
    const el = markerEls[i]
    const state = markerState[i]!
    if (!el) return
    const lat = place.lat * toRad
    const lon = place.lon * toRad + rot
    const cosLat = Math.cos(lat)
    const z = sinT * Math.sin(lat) + cosT * cosLat * Math.cos(lon)
    const sx = cx + radius * cosLat * Math.sin(lon)
    const sy = cy - radius * (cosT * Math.sin(lat) - sinT * cosLat * Math.cos(lon))
    const facing = Math.min(1, Math.max(0, (z - 0.12) / 0.18))
    const bottomFade = Math.min(1, Math.max(0, (height - sy) / (height * (1 - FADE_FROM))))
    const opacity = Math.round(facing * bottomFade * 100) / 100
    if (opacity !== state.opacity) {
      if (opacity === 0) el.style.visibility = 'hidden'
      else if (state.opacity <= 0) el.style.visibility = ''
      el.style.opacity = String(opacity)
      state.opacity = opacity
    }
    if (opacity === 0) return
    const transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) scale(${(0.65 + 0.35 * z).toFixed(3)})`
    if (transform !== state.transform) {
      el.style.transform = transform
      state.transform = transform
    }
    const zIndex = String(Math.round(z * 100))
    if (zIndex !== state.zIndex) {
      el.style.zIndex = zIndex
      state.zIndex = zIndex
    }
  })
}

const tick = (time: number) => {
  if (!running) return
  if (lastTime) rotation += ((time - lastTime) / 1000) * SPEED
  lastTime = time
  draw()
  frame = requestAnimationFrame(tick)
}

const start = () => {
  if (running || reducedMotion) return
  running = true
  lastTime = 0
  frame = requestAnimationFrame(tick)
}
const stop = () => {
  running = false
  cancelAnimationFrame(frame)
}

// Pleine largeur : même largeur que la zone qui défile (#main, barre de défilement exclue), le
// bandeau est décalé vers la gauche d'autant que la colonne est décalée.
const resize = () => {
  const band = bandRef.value
  const canvases = [backRef.value, canvasRef.value, shadeRef.value]
  const main = document.getElementById('main')
  const parent = band?.parentElement
  if (!band || canvases.some((canvas) => !canvas) || !main || !parent) return
  const mainRect = main.getBoundingClientRect()
  const parentRect = parent.getBoundingClientRect()
  width = main.clientWidth
  // Bord gauche du contenu du parent (marge intérieure comprise).
  const contentLeft = parentRect.left + parseFloat(getComputedStyle(parent).paddingLeft)
  bleed.value = { width: `${width}px`, marginLeft: `${mainRect.left - contentLeft}px` }
  const { radius } = geometry()
  height = Math.round(36 + radius * (width < 700 ? 0.62 : 0.5))
  dpr = Math.min(window.devicePixelRatio || 1, 2)
  // Terres, redessinées à chaque image : résolution plafonnée à 1,5× (un aplat de couleur, la
  // différence ne se voit pas, et c'est près de deux fois moins de pixels à remplir sur un écran 2×).
  landDpr = Math.min(dpr, 1.5)
  canvases.forEach((canvas) => {
    const scale = canvas === canvasRef.value ? landDpr : dpr
    canvas!.width = Math.round(width * scale)
    canvas!.height = Math.round(height * scale)
    canvas!.style.width = `${width}px`
    canvas!.style.height = `${height}px`
  })
  band.style.height = `${height}px`
  drawStatic()
  draw()
}


// Couleur du thème changée : les calques fixes ne se redessinent pas d'eux-mêmes.
watch(
  () => theme.current.value.colors.primary,
  () => {
    drawStatic()
    draw()
  }
)
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
let resizeObserver: ResizeObserver | null = null
let viewObserver: IntersectionObserver | null = null

onMounted(() => {
  land = decodeLand()
  const longest = Math.max(...land.map((ring) => ring.lon.length))
  px = new Float32Array(longest)
  py = new Float32Array(longest)
  pz = new Float32Array(longest)
  resize()
  const main = document.getElementById('main')
  resizeObserver = new ResizeObserver(resize)
  if (main) resizeObserver.observe(main)
  viewObserver = new IntersectionObserver(([entry]) => (entry?.isIntersecting ? start() : stop()), { threshold: 0 })
  if (bandRef.value) viewObserver.observe(bandRef.value)
})

onBeforeUnmount(() => {
  stop()
  resizeObserver?.disconnect()
  viewObserver?.disconnect()
})
</script>

<style scoped>
.globe-anim {
  position: relative;
  overflow: hidden;
  /* Le bas du globe se fond dans la page : effacé dans les calques eux-mêmes (cf. `fadeBottom`). */
}

/* Calques superposés (fond, terres, relief), sous les vignettes. */
.globe-anim__canvas {
  position: absolute;
  top: 0;
  left: 0;
  display: block;
}

.globe-anim__marker {
  position: absolute;
  left: 0;
  top: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  /* Ancré sur la ville : la pointe (le point) est à l'origine. */
  translate: -50% calc(-100% + 5px);
  transform-origin: 50% calc(100% - 5px);
  opacity: 0;
  pointer-events: none;
  will-change: transform, opacity;
}

.globe-anim__thumb {
  position: relative;
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  overflow: hidden;
  border: 3px solid rgb(var(--v-theme-pmWhite));
  border-radius: var(--pm-radius-lg);
  background: var(--thumb-bg);
  box-shadow: var(--pm-shadow-md);
}

.globe-anim__thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.globe-anim__thumb-icon {
  color: rgba(var(--v-theme-pmWhite), var(--pm-alpha-90));
  font-size: var(--pm-text-2xl);
  width: 1em;
  height: 1em;
}

/* Point posé sur la ville, sous la vignette. */
.globe-anim__dot {
  width: 10px;
  height: 10px;
  margin-top: 4px;
  border: 2px solid rgb(var(--v-theme-pmWhite));
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  box-shadow: var(--pm-shadow-strong);
}

@media (max-width: 700px) {
  .globe-anim__thumb {
    width: 40px;
    height: 40px;
    border-width: 2px;
    border-radius: var(--pm-radius-md);
  }

  .globe-anim__thumb-icon {
    font-size: var(--pm-text-xl);
  }
}
</style>
