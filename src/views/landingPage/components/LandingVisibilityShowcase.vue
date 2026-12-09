<template>
  <!-- Page « Qui voit quoi » (/bienvenue/visibilite) : le même album vu côte à côte par « Vous », « Un
       abonné » et « Un visiteur ». Sur ordinateur, la scène suit la section en cours de lecture
       (`part`) : album public, réservé aux abonnés, privé, réglage photo par photo, puis le tableau
       récapitulatif. Sur mobile (`auto`), elle passe toute seule d'une partie à l'autre. -->
  <div ref="rootRef" class="vshow" :class="{ 'vshow--auto': auto }" aria-hidden="true">
    <!-- Repères des parties (mobile : on voit où on en est). -->
    <div v-if="auto" class="vshow__dots">
      <span v-for="key in PARTS" :key="key" :class="{ 'vshow__dot--on': key === current }" class="vshow__dot" />
    </div>

    <Transition name="vshow-scene" mode="out-in">
      <!-- Récapitulatif : qui voit quoi, pour chaque type d'album -->
      <div v-if="current === 'resume'" key="resume" class="vshow__scene vshow__matrix">
        <span class="vshow__matrix-title">Qui voit quoi ?</span>
        <div class="vshow__table">
          <span />
          <span v-for="col in MATRIX_COLUMNS" :key="col.label" class="vshow__col-head">
            <span class="vshow__who-avatar" :style="{ background: col.color }"><v-icon :icon="col.icon" /></span>
            {{ col.label }}
          </span>
          <template v-for="(row, r) in MATRIX_ROWS" :key="row.label">
            <span class="vshow__row-head">
              <span class="vshow__level" :class="`vshow__level--${row.level}`"><v-icon :icon="LEVELS[row.level].icon" /></span>
              {{ row.label }}
            </span>
            <span
              v-for="(cell, c) in row.cells"
              :key="c"
              class="vshow__cell"
              :class="`vshow__cell--${cell.tone}`"
              :style="{ animationDelay: `${(r * MATRIX_COLUMNS.length + c) * 0.12}s` }"
            >
              <v-icon :icon="cell.tone === 'none' ? mdiClose : cell.tone === 'all' ? mdiCheckAll : mdiCheck" />
              <small>{{ cell.text }}</small>
            </span>
          </template>
        </div>
      </div>

      <!-- Un album vu par trois personnes -->
      <div v-else :key="current" class="vshow__scene">
        <div class="vshow__album-head">
          <span class="vshow__album-icon"><v-icon :icon="mdiBookOpenPageVariantOutline" /></span>
          <span class="vshow__album-text">
            <strong>Album « Lisbonne »</strong>
            <small>{{ scene.caption }}</small>
          </span>
          <span class="vshow__album-pill" :class="`vshow__level--${scene.album}`">
            <v-icon :icon="LEVELS[scene.album].icon" />{{ ALBUM_LABELS[scene.album] }}
          </span>
        </div>

        <div class="vshow__viewers">
          <div v-for="(item, key) in VIEWERS" :key="key" class="vshow__viewer">
            <div class="vshow__viewer-head">
              <span class="vshow__who-avatar" :style="{ background: item.color }"><v-icon :icon="item.icon" /></span>
              <span class="vshow__viewer-text">
                <strong>{{ item.label }}</strong>
                <small>{{ viewerSummary(key) }}</small>
              </span>
            </div>

            <!-- L'album n'existe pas pour cette personne -->
            <div v-if="!albumVisibleTo(key)" class="vshow__absent">
              <v-icon :icon="mdiEyeOffOutline" />
              <span>{{ key === 'everyone' && scene.album === 'followers' ? 'Album invisible : il faut vous suivre' : 'Album invisible pour lui' }}</span>
            </div>
            <div v-else class="vshow__grid">
              <span
                v-for="(photo, i) in PHOTOS"
                :key="i"
                class="vshow__photo"
                :class="{ 'vshow__photo--hidden': !photoVisibleTo(key, i), 'vshow__photo--focus': focus === i && key === 'me' }"
                :style="{ animationDelay: `${i * 0.06 + 0.1}s` }"
              >
                <img :src="photo" alt="" />
                <span v-if="key === 'me' && levels[i] !== scene.album" class="vshow__badge" :class="`vshow__level--${levels[i]}`">
                  <v-icon :icon="LEVELS[levels[i]!].icon" />
                </span>
                <span class="vshow__ghost"><v-icon :icon="mdiEyeOffOutline" /></span>
              </span>
            </div>

            <!-- Photo par photo : le choix en cours, dans la colonne « Vous » -->
            <div v-if="current === 'photo' && key === 'me'" class="vshow__picker">
              <span
                v-for="(level, lk) in LEVELS"
                :key="lk"
                class="vshow__pick"
                :class="{ 'vshow__pick--on': focus !== null && levels[focus] === lk }"
              >
                <span class="vshow__level" :class="`vshow__level--${lk}`"><v-icon :icon="level.icon" /></span>
                {{ level.label }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import {
  mdiAccount,
  mdiAccountCircle,
  mdiAccountHeart,
  mdiAccountHeartOutline,
  mdiAccountGroup,
  mdiBookOpenPageVariantOutline,
  mdiCheck,
  mdiCheckAll,
  mdiClose,
  mdiEarth,
  mdiEyeOffOutline,
  mdiLockOutline
} from '@mdi/js'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { landingThumb, wait } from './landingAnim'
import { PALETTE } from '@/assets/styles/palette'

type ILevel = 'public' | 'followers' | 'private'
type IViewer = 'me' | 'follower' | 'everyone'
type IPart = 'public' | 'abonnes' | 'prive' | 'photo' | 'resume'

const props = defineProps<{ part?: string; auto?: boolean }>()

const PARTS: IPart[] = ['public', 'abonnes', 'prive', 'photo', 'resume']

// Mêmes couleurs que les autres animations de confidentialité : bleu = tout le monde, orange =
// abonnés, rouge = vous.
const LEVELS: Record<ILevel, { label: string; icon: string }> = {
  public: { label: 'Public', icon: mdiEarth },
  followers: { label: 'Abonnés', icon: mdiAccountHeartOutline },
  private: { label: 'Privé', icon: mdiLockOutline }
}
const ALBUM_LABELS: Record<ILevel, string> = { public: 'Public', followers: 'Abonnés', private: 'Privé' }
const VIEWERS: Record<IViewer, { label: string; icon: string; color: string; sees: ILevel[] }> = {
  me: { label: 'Vous', icon: mdiAccountCircle, color: PALETTE.pmBrick, sees: ['public', 'followers', 'private'] },
  follower: { label: 'Un abonné', icon: mdiAccountHeart, color: PALETTE.pmRust, sees: ['public', 'followers'] },
  everyone: { label: 'Un visiteur', icon: mdiAccount, color: PALETTE.pmBlue, sees: ['public'] }
}

const PHOTOS = Array.from({ length: 6 }, (_, i) => landingThumb(i * 5 + 3))

// Chaque partie : visibilité de l'album et de ses photos (une photo n'est jamais plus visible que
// son album, comme dans l'appli).
const SCENES: Record<Exclude<IPart, 'resume'>, { album: ILevel; photos: ILevel[]; caption: string }> = {
  public: {
    album: 'public',
    photos: ['public', 'public', 'followers', 'public', 'private', 'public'],
    caption: 'Public, avec 1 photo pour les abonnés et 1 photo privée'
  },
  abonnes: {
    album: 'followers',
    photos: ['followers', 'followers', 'followers', 'private', 'followers', 'followers'],
    caption: 'Réservé à vos abonnés, avec 1 photo privée'
  },
  prive: {
    album: 'private',
    photos: ['private', 'private', 'private', 'private', 'private', 'private'],
    caption: 'Privé : rien que pour vous'
  },
  photo: {
    album: 'public',
    photos: ['public', 'public', 'public', 'public', 'public', 'public'],
    caption: 'Changez la visibilité d’une photo : les colonnes suivent'
  }
}

const MATRIX_COLUMNS = [
  { label: 'Vous', icon: mdiAccountCircle, color: PALETTE.pmBrick },
  { label: 'Un abonné', icon: mdiAccountHeart, color: PALETTE.pmRust },
  { label: 'Un visiteur', icon: mdiAccount, color: PALETTE.pmBlue },
  { label: 'Communauté', icon: mdiAccountGroup, color: PALETTE.pmForest }
]
const MATRIX_ROWS: { level: ILevel; label: string; cells: { tone: 'all' | 'some' | 'none'; text: string }[] }[] = [
  {
    level: 'public',
    label: 'Album public',
    cells: [
      { tone: 'all', text: 'Tout' },
      { tone: 'some', text: 'Publiques + abonnés' },
      { tone: 'some', text: 'Photos publiques' },
      { tone: 'some', text: 'Photos publiques' }
    ]
  },
  {
    level: 'followers',
    label: 'Album abonnés',
    cells: [
      { tone: 'all', text: 'Tout' },
      { tone: 'some', text: 'Sauf les privées' },
      { tone: 'none', text: 'Rien' },
      { tone: 'none', text: 'Rien' }
    ]
  },
  {
    level: 'private',
    label: 'Album privé',
    cells: [
      { tone: 'all', text: 'Tout' },
      { tone: 'none', text: 'Rien' },
      { tone: 'none', text: 'Rien' },
      { tone: 'none', text: 'Rien' }
    ]
  }
]

const rootRef = ref<HTMLElement>()
const autoPart = ref<IPart>('public')
const current = computed<IPart>(() =>
  props.auto ? autoPart.value : PARTS.includes(props.part as IPart) ? (props.part as IPart) : 'public'
)
const scene = computed(() => SCENES[current.value === 'resume' ? 'public' : current.value])

// Visibilité des photos affichées (la partie « photo par photo » les fait changer).
const levels = ref<ILevel[]>([...SCENES.public.photos])
const focus = ref<number | null>(null)

const albumVisibleTo = (key: IViewer) => VIEWERS[key].sees.includes(scene.value.album)
const photoVisibleTo = (key: IViewer, i: number) => VIEWERS[key].sees.includes(levels.value[i]!)
const viewerSummary = (key: IViewer) => {
  if (!albumVisibleTo(key)) return 'Ne voit pas l’album'
  const count = levels.value.filter((level) => VIEWERS[key].sees.includes(level)).length
  return count === PHOTOS.length ? `Voit les ${count} photos` : `Voit ${count} photo${count > 1 ? 's' : ''} sur ${PHOTOS.length}`
}

// Partie « photo par photo » : une photo après l'autre passe par Abonnés puis Privé, et les colonnes
// « Un abonné » et « Un visiteur » se mettent à jour.
const isStatic = window.matchMedia('(prefers-reduced-motion: reduce)').matches
let demoId = 0
const playPhotoDemo = async () => {
  const id = ++demoId
  const alive = () => id === demoId && current.value === 'photo'
  levels.value = [...SCENES.photo.photos]
  if (isStatic) {
    levels.value = ['public', 'followers', 'public', 'private', 'public', 'followers']
    return
  }
  const order = [1, 3, 5]
  while (alive()) {
    for (const i of order) {
      for (const level of ['followers', 'private'] as ILevel[]) {
        if (!alive()) return
        focus.value = i
        await wait(700)
        if (!alive()) return
        levels.value[i] = level
        await wait(1100)
      }
    }
    if (!alive()) return
    focus.value = null
    await wait(1200)
    levels.value = [...SCENES.photo.photos]
    await wait(800)
  }
}

watch(
  current,
  (part) => {
    focus.value = null
    if (part === 'photo') void playPhotoDemo()
    else {
      demoId++
      if (part !== 'resume') levels.value = [...SCENES[part].photos]
    }
  },
  { immediate: true }
)

// Mobile : passage automatique d'une partie à l'autre, seulement quand la scène est à l'écran.
let timer: ReturnType<typeof setInterval> | null = null
let observer: IntersectionObserver | null = null
const AUTO_DELAY: Record<IPart, number> = { public: 5000, abonnes: 5000, prive: 4500, photo: 9000, resume: 6000 }
const scheduleNext = () => {
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => {
    autoPart.value = PARTS[(PARTS.indexOf(autoPart.value) + 1) % PARTS.length]!
    scheduleNext()
  }, AUTO_DELAY[autoPart.value])
}
onMounted(() => {
  if (!props.auto || isStatic) return
  observer = new IntersectionObserver(
    ([entry]) => {
      if (entry?.isIntersecting) scheduleNext()
      else if (timer) clearTimeout(timer)
    },
    { threshold: 0.3 }
  )
  if (rootRef.value) observer.observe(rootRef.value)
})
onBeforeUnmount(() => {
  demoId++
  if (timer) clearTimeout(timer)
  observer?.disconnect()
})
</script>

<style scoped>
.vshow {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 420px;
  padding: 22px;
  overflow: hidden;
  border-radius: var(--pm-radius-xl);
  background: rgb(var(--v-theme-pmWhite));
  color: rgb(var(--v-theme-pmInk));
  box-shadow: var(--pm-shadow-lg);
  container-type: inline-size;
}

.vshow--auto {
  min-height: 0;
  padding: 16px;
  border-radius: var(--pm-radius-xl);
}

.vshow .v-icon {
  width: 1em;
  height: 1em;
}

.vshow__scene {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 18px;
  height: 100%;
}

.vshow-scene-enter-active,
.vshow-scene-leave-active {
  transition:
    opacity 0.3s ease,
    translate 0.3s ease;
}

.vshow-scene-enter-from {
  opacity: 0;
  translate: 0 14px;
}

.vshow-scene-leave-to {
  opacity: 0;
  translate: 0 -14px;
}

/* Repères (mobile) */
.vshow__dots {
  display: flex;
  justify-content: center;
  gap: 6px;
  margin-bottom: 12px;
}

.vshow__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-18));
  transition:
    width 0.3s ease,
    background 0.3s ease;
}

.vshow__dot--on {
  width: 20px;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-primary));
}

/* En-tête de l'album */
.vshow__album-head {
  display: flex;
  align-items: center;
  gap: 12px;
}

.vshow__album-icon {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
  font-size: 22px;
}

.vshow__album-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.vshow__album-text strong {
  font-size: var(--pm-text-lg);
}

.vshow__album-text small {
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
}

.vshow__album-pill {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 5px;
  padding: 5px 12px;
  border-radius: var(--pm-radius-pill);
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-sm);
  font-weight: 800;
  animation: vshow-pop 0.45s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.vshow__level--public {
  background: rgb(var(--v-theme-pmBlue));
}

.vshow__level--followers {
  background: rgb(var(--v-theme-pmRust));
}

.vshow__level--private {
  background: rgb(var(--v-theme-pmBrick));
}

/* Trois personnes */
.vshow__viewers {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  min-height: 0;
}

.vshow__viewer {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  border-radius: var(--pm-radius-lg);
  background: rgb(var(--v-theme-pmPaper));
}

.vshow__viewer-head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.vshow__who-avatar {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  color: rgb(var(--v-theme-pmWhite));
  font-size: 18px;
}

.vshow__viewer-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.vshow__viewer-text strong {
  font-size: var(--pm-text-sm);
}

.vshow__viewer-text small {
  font-size: var(--pm-text-2xs);
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
}

.vshow__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}

.vshow__photo {
  position: relative;
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: var(--pm-radius-md);
  background: rgb(var(--v-theme-pmMist));
  animation: vshow-in 0.4s ease both;
  transition:
    box-shadow 0.25s ease,
    scale 0.25s ease;
}

.vshow__photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition:
    opacity 0.45s ease,
    filter 0.45s ease;
}

.vshow__photo--focus {
  scale: 0.92;
  box-shadow: var(--pm-ring-focus);
}

.vshow__badge {
  position: absolute;
  right: 5px;
  bottom: 5px;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  color: rgb(var(--v-theme-pmWhite));
  font-size: 13px;
  box-shadow: var(--pm-shadow-strong);
  animation: vshow-pop 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.vshow__ghost {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  border: 2px dashed rgba(var(--v-theme-pmBlack), var(--pm-alpha-18));
  border-radius: inherit;
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-35));
  font-size: var(--pm-text-xl);
  opacity: 0;
  transition: opacity 0.45s ease;
}

.vshow__photo--hidden {
  background: rgb(var(--v-theme-pmPaper));
}

.vshow__photo--hidden img {
  opacity: 0;
  filter: blur(4px) grayscale(1);
}

.vshow__photo--hidden .vshow__ghost {
  opacity: 1;
}

/* Album invisible */
/* Même hauteur que la grille de photos (2 colonnes × 3 rangées de carrés). */
.vshow__absent {
  display: flex;
  aspect-ratio: 2 / 3;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px;
  border: 2px dashed rgba(var(--v-theme-pmBlack), var(--pm-alpha-12));
  border-radius: var(--pm-radius-lg);
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
  font-size: var(--pm-text-xs);
  font-weight: 700;
  text-align: center;
  animation: vshow-in 0.4s ease both;
}

.vshow__absent .v-icon {
  font-size: 28px;
}

/* Choix de la visibilité (photo par photo) */
.vshow__picker {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.vshow__pick {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 8px;
  border-radius: var(--pm-radius-md);
  font-size: var(--pm-text-xs);
  font-weight: 700;
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
  transition:
    background 0.25s ease,
    color 0.25s ease;
}

.vshow__pick--on {
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

.vshow__pick .vshow__level {
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  color: rgb(var(--v-theme-pmWhite));
  font-size: 11px;
}

/* Récapitulatif */
.vshow__matrix {
  justify-content: center;
}

.vshow__matrix-title {
  font-family: 'Fraunces Variable', Georgia, serif;
  font-size: var(--pm-text-2xl);
  font-weight: 700;
  text-align: center;
}

.vshow__table {
  display: grid;
  grid-template-columns: minmax(110px, 1.2fr) repeat(4, minmax(0, 1fr));
  gap: 8px;
  align-items: stretch;
}

.vshow__col-head {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  font-size: var(--pm-text-xs);
  font-weight: 800;
  text-align: center;
}

.vshow__row-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--pm-text-sm);
  font-weight: 800;
}

.vshow__row-head .vshow__level {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-md);
}

.vshow__cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-height: 64px;
  padding: 6px;
  border-radius: var(--pm-radius-lg);
  text-align: center;
  animation: vshow-pop 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) both;
}

.vshow__cell .v-icon {
  font-size: 22px;
}

.vshow__cell small {
  font-size: var(--pm-text-2xs);
  font-weight: 700;
  line-height: 1.25;
}

.vshow__cell--all {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
}

.vshow__cell--some {
  background: rgba(var(--v-theme-pmRust), var(--pm-alpha-12));
  color: rgb(var(--v-theme-pmRust));
}

.vshow__cell--none {
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-4));
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-35));
}

@keyframes vshow-in {
  from {
    opacity: 0;
    translate: 0 8px;
  }
}

@keyframes vshow-pop {
  from {
    opacity: 0;
    scale: 0.6;
  }
}

/* Écran étroit (mobile, ou colonne de droite serrée) */
@container (max-width: 520px) {
  .vshow__viewers {
    gap: 8px;
  }

  .vshow__viewer {
    gap: 8px;
    padding: 8px;
    border-radius: var(--pm-radius-lg);
  }

  .vshow__viewer-head {
    flex-direction: column;
    text-align: center;
  }

  .vshow__grid {
    gap: 4px;
  }

  .vshow__badge {
    width: 16px;
    height: 16px;
    font-size: 10px;
  }

  .vshow__album-pill {
    padding: 4px 9px;
  }

  .vshow__table {
    grid-template-columns: minmax(76px, 1fr) repeat(4, minmax(0, 1fr));
    gap: 5px;
  }

  .vshow__row-head {
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
    font-size: var(--pm-text-xs);
  }

  .vshow__cell {
    min-height: 54px;
    padding: 4px;
  }

  .vshow__cell small {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .vshow__photo,
  .vshow__cell,
  .vshow__badge,
  .vshow__album-pill,
  .vshow__absent {
    animation: none;
  }
}
</style>
