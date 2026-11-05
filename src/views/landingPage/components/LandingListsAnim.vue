<template>
  <!-- Bloc « listes d'adresses » de /bienvenue : une liste partagée vide et sa carte ; trois
       contributeurs (couleurs de l'animation confidentialité) tiennent chacun une adresse. Ils les
       ajoutent l'un après l'autre (la ligne apparaît, son repère tombe sur la carte), puis des cœurs
       partent vers les adresses : la plus likée remonte en tête avec une médaille et son repère
       pulse. Tout s'efface et recommence. Séquence pilotée en JS (états +
       transitions CSS), en pause hors de l'écran. -->
  <div
    ref="rootRef"
    class="lists-anim"
    :class="{ 'lists-anim--phone': mobile, 'lists-anim--static': reducedMotion }"
    aria-hidden="true"
  >
    <!-- Carte de la liste -->
    <div class="lists-anim__card" :style="box(layout.card)">
      <div class="lists-anim__head" :style="{ height: `${layout.head * 100}%` }">
        <div class="lists-anim__title">Les meilleurs cafés de Lisbonne</div>
        <div class="lists-anim__meta">
          <span class="lists-anim__mini-avatars">
            <span v-for="person in PEOPLE" :key="person.name" :style="{ background: person.color }" />
          </span>
          3 contributeurs · liste publique
        </div>
      </div>
    </div>

    <!-- Carte de la liste : un repère par adresse ajoutée -->
    <div class="lists-anim__map" :style="box(mapBox)">
      <svg viewBox="0 0 120 120" preserveAspectRatio="xMidYMid slice">
        <rect width="120" height="120" :fill="PALETTE.pmPaper" />
        <path d="M70 0 C 80 18 100 22 120 20 L120 0 Z" :fill="PALETTE.pmMint" />
        <path d="M-5 92 C 30 84 60 100 90 90 S 115 86 125 88 L125 125 L-5 125 Z" :fill="PALETTE.pmWater" />
        <path v-for="d in STREETS" :key="d" :d="d" :stroke="PALETTE.pmWhite" stroke-width="3.5" fill="none" />
        <path d="M0 78 L120 40" :stroke="PALETTE.pmHoney" stroke-width="4" fill="none" />
      </svg>
      <span
        v-for="(row, i) in ROWS"
        :key="`pin-${row.name}`"
        class="lists-anim__pin"
        :class="{
          'lists-anim__pin--on': added[i],
          'lists-anim__pin--top': medal && order[0] === i,
          'lists-anim__pin--leaving': leaving
        }"
        :style="{ left: `${row.pin[0]}%`, top: `${row.pin[1]}%`, '--color': typeColor(row) }"
      >
        <v-icon :icon="typeIcon(row)" />
      </span>
    </div>

    <!-- Lignes (place selon le classement) -->
    <span v-for="(_, i) in ROWS" :key="`slot-${i}`" class="lists-anim__slot" :style="box(rowBox(i))" />
    <div
      v-for="(row, i) in ROWS"
      :key="row.name"
      class="lists-anim__row"
      :class="{ 'lists-anim__row--on': added[i], 'lists-anim__row--leaving': leaving }"
      :style="{ ...box(rowBox(order.indexOf(i))), '--color': typeColor(row) }"
    >
      <span class="lists-anim__row-icon"><v-icon :icon="typeIcon(row)" /></span>
      <span class="lists-anim__row-text">
        <span class="lists-anim__row-name">{{ row.name }}</span>
        <span class="lists-anim__row-by">
          <span class="lists-anim__row-dot" :style="{ background: PEOPLE[row.by]!.color }" />
          ajouté par {{ PEOPLE[row.by]!.name }}
        </span>
      </span>
      <span v-if="medal && order[0] === i" class="lists-anim__medal"><v-icon :icon="mdiMedal" /></span>
      <span class="lists-anim__likes" :class="{ 'lists-anim__likes--bump': bump === i }">
        <v-icon :icon="mdiHeart" />
        {{ likes[i] }}
      </span>
    </div>

    <!-- Contributeurs, avec l'adresse qu'ils vont ajouter -->
    <span
      v-for="(person, p) in PEOPLE"
      :key="person.name"
      class="lists-anim__person"
      :style="{ left: `${layout.people[p]![0]}%`, top: `${layout.people[p]![1]}%`, '--color': person.color }"
    >
      <span class="lists-anim__person-inner">
        <span class="lists-anim__avatar"><v-icon :icon="mdiAccount" /></span>
        <span class="lists-anim__name">{{ person.name }}</span>
      </span>
    </span>

    <!-- Adresses volantes (une par contributeur) -->
    <span
      v-for="(row, i) in ROWS"
      :key="`fly-${row.name}`"
      class="lists-anim__fly"
      :class="`lists-anim__fly--${flyStates[i]}`"
      :style="flyStyle(i)"
    >
      <span class="lists-anim__fly-badge"><v-icon :icon="typeIcon(row)" /></span>
    </span>

    <!-- Cœurs -->
    <span
      v-for="(heart, h) in HEARTS"
      :key="`heart-${h}`"
      class="lists-anim__heart"
      :class="{ 'lists-anim__heart--fly': heartsFlying[h] }"
      :style="heartStyle(heart)"
    >
      <v-icon :icon="mdiHeart" />
    </span>
  </div>
</template>

<script setup lang="ts">
import { getAdresseTypeConfig } from '@/views/adressesPage/adresseTypeConfig'
import { ADRESSE_TYPE } from '@/views/adressesPage/interfaces/IAdresseType'
import { mdiAccount, mdiHeart, mdiMedal } from '@mdi/js'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useDisplay } from 'vuetify'
import { PALETTE } from '@/assets/styles/palette'

interface IRect {
  left: number
  top: number
  width: number
  height: number
}

// Mêmes couleurs que l'animation confidentialité (LandingPrivacyAnim).
const PEOPLE = [
  { name: 'Léa', color: PALETTE.pmRed },
  { name: 'Tom', color: PALETTE.pmOrange },
  { name: 'Inès', color: PALETTE.pmSky }
]

// Une adresse par contributeur, dans l'ordre d'ajout ; `pin` : position sur la carte (% de la carte).
const ROWS = [
  { name: 'Café A Brasileira', type: ADRESSE_TYPE.CAFE, by: 0, pin: [36, 34] },
  { name: 'Park Bar', type: ADRESSE_TYPE.BAR, by: 1, pin: [68, 52] },
  { name: 'Pastéis de Belém', type: ADRESSE_TYPE.PATISSERIE, by: 2, pin: [22, 72] }
]
const STREETS = ['M0 18 L120 30', 'M0 58 L120 50', 'M28 0 L40 92', 'M88 0 L76 90', 'M58 0 L60 96']
const typeIcon = (row: (typeof ROWS)[number]) => getAdresseTypeConfig(row.type).icon
const typeColor = (row: (typeof ROWS)[number]) => getAdresseTypeConfig(row.type).hexColor

// Likes : qui like quelle ligne. Résultat : Pastéis 2, Café 1, Park Bar 0 → Pastéis passe en tête.
const HEARTS = [
  { from: 0, row: 2 },
  { from: 1, row: 2 },
  { from: 2, row: 0 }
]
const FINAL_ORDER = [2, 0, 1]

const { mobile } = useDisplay()
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Un seul écran, comme la page d'une liste dans l'appli : en-tête, puis la liste et sa carte.
// Ordinateur : contributeurs à gauche, liste à gauche de la carte. Téléphone : contributeurs
// au-dessus, carte sous la liste. Rectangles en % du bloc ; `head`, `row`, `listWidth` en part de
// l'écran ; `map` en part de l'écran (gauche, haut, largeur, hauteur).
const layout = computed(() =>
  mobile.value
    ? {
        card: { left: 5, top: 15, width: 90, height: 83 },
        head: 0.17,
        row: 0.135,
        listWidth: 0.92,
        map: { left: 0.04, top: 0.63, width: 0.92, height: 0.34 },
        people: [
          [16, 7.5],
          [50, 7.5],
          [84, 7.5]
        ]
      }
    : {
        card: { left: 17, top: 9, width: 80, height: 82 },
        head: 0.22,
        row: 0.22,
        listWidth: 0.53,
        map: { left: 0.6, top: 0.27, width: 0.37, height: 0.69 },
        people: [
          [8, 20],
          [8, 50],
          [8, 80]
        ]
      }
)

const rowBox = (place: number): IRect => {
  const { card, head, row, listWidth } = layout.value
  return {
    left: card.left + card.width * 0.03,
    top: card.top + card.height * (head + 0.04 + place * row),
    width: card.width * listWidth,
    height: card.height * (row - 0.04)
  }
}
const mapBox = computed<IRect>(() => {
  const { card, map } = layout.value
  return {
    left: card.left + card.width * map.left,
    top: card.top + card.height * map.top,
    width: card.width * map.width,
    height: card.height * map.height
  }
})
const box = (rect: IRect) => ({
  left: `${rect.left}%`,
  top: `${rect.top}%`,
  width: `${rect.width}%`,
  height: `${rect.height}%`
})

const flyStyle = (i: number) => {
  const from = layout.value.people[ROWS[i]!.by]!
  const target = rowBox(i)
  return {
    '--color': typeColor(ROWS[i]!),
    '--fx': `${from[0]}%`,
    '--fy': `${from[1]}%`,
    '--tx': `${target.left + target.height * 0.5}%`,
    '--ty': `${target.top + target.height / 2}%`
  }
}

// Cœur : du contributeur vers le compteur de la ligne (bout droit de la ligne, avant classement).
const heartStyle = (heart: (typeof HEARTS)[number]) => {
  const from = layout.value.people[heart.from]!
  const target = rowBox(heart.row)
  return {
    '--fx': `${from[0]}%`,
    '--fy': `${from[1]}%`,
    '--tx': `${target.left + target.width - 6}%`,
    '--ty': `${target.top + target.height / 2}%`
  }
}

// --- Séquence ---
type IFlyState = 'ready' | 'fly' | 'gone'
const flyStates = ref<IFlyState[]>([])
const added = ref<boolean[]>([])
const likes = ref<number[]>([])
const heartsFlying = ref<boolean[]>([])
const order = ref<number[]>([0, 1, 2])
const bump = ref(-1)
const medal = ref(false)
const leaving = ref(false)

let running = false
let runId = 0
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const reset = () => {
  flyStates.value = ROWS.map(() => 'ready')
  added.value = ROWS.map(() => false)
  likes.value = ROWS.map(() => 0)
  heartsFlying.value = HEARTS.map(() => false)
  order.value = [0, 1, 2]
  bump.value = -1
  medal.value = false
  leaving.value = false
}

const run = async () => {
  const id = ++runId
  const alive = () => running && id === runId
  while (alive()) {
    reset()
    await wait(800)
    // Ajouts
    for (let i = 0; i < ROWS.length && alive(); i++) {
      flyStates.value[i] = 'fly'
      await wait(700)
      if (!alive()) return
      added.value[i] = true
      flyStates.value[i] = 'gone'
      await wait(500)
    }
    // Likes
    for (let h = 0; h < HEARTS.length && alive(); h++) {
      heartsFlying.value[h] = true
      await wait(650)
      if (!alive()) return
      const row = HEARTS[h]!.row
      likes.value[row]!++
      bump.value = row
      await wait(250)
      bump.value = -1
      heartsFlying.value[h] = false
    }
    if (!alive()) return
    // Classement
    await wait(300)
    order.value = [...FINAL_ORDER]
    await wait(650)
    medal.value = true
    await wait(2400)
    if (!alive()) return
    leaving.value = true
    await wait(700)
  }
}

const start = () => {
  if (running || reducedMotion) return
  running = true
  run()
}
const stop = () => {
  running = false
}

// Mouvement réduit : liste complète, déjà classée.
const showFinal = () => {
  reset()
  flyStates.value = ROWS.map(() => 'gone')
  added.value = ROWS.map(() => true)
  likes.value = [1, 0, 2]
  order.value = [...FINAL_ORDER]
  medal.value = true
}

const rootRef = ref<HTMLElement>()
let observer: IntersectionObserver | null = null
onMounted(() => {
  if (reducedMotion) showFinal()
  else reset()
  observer = new IntersectionObserver(([entry]) => (entry?.isIntersecting ? start() : stop()), { threshold: 0.2 })
  if (rootRef.value) observer.observe(rootRef.value)
})
onBeforeUnmount(() => {
  stop()
  observer?.disconnect()
})
</script>

<style scoped>
.lists-anim {
  position: relative;
  /* Sur mobile, la page centre le texte de ses blocs : pas dans l'animation. */
  text-align: left;
  width: 100%;
  max-width: 580px;
  margin: 0 auto;
  aspect-ratio: 16 / 11;
  overflow: hidden;
  container-type: inline-size;
}

.lists-anim--phone {
  max-width: 380px;
  aspect-ratio: 1 / 1.45;
}

/* ---------- Carte de la liste ---------- */
.lists-anim__card {
  position: absolute;
  overflow: hidden;
  border-radius: 2.2cqw;
  background: rgb(var(--v-theme-pmWhite));
  box-shadow:
    var(--pm-ring), var(--pm-shadow-cqw-float);
}

.lists-anim__head {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.8cqw;
  padding: 0 3cqw;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

.lists-anim__title {
  font-size: 2.6cqw;
  font-weight: 800;
  line-height: 1.15;
}

.lists-anim__meta {
  display: flex;
  align-items: center;
  gap: 1.2cqw;
  font-size: 1.5cqw;
  opacity: var(--pm-alpha-90);
}

.lists-anim__mini-avatars {
  display: flex;
}

.lists-anim__mini-avatars span {
  width: 2.4cqw;
  height: 2.4cqw;
  margin-right: -0.7cqw;
  border: 0.3cqw solid rgb(var(--v-theme-primary));
  border-radius: 50%;
}

/* ---------- Carte de la liste ---------- */
/* Dans l'écran de la liste : pas de cadre propre, juste des coins arrondis. */
.lists-anim__map {
  position: absolute;
  overflow: hidden;
  border-radius: 1.6cqw;
  background: rgb(var(--v-theme-pmPaper));
  box-shadow: var(--pm-ring);
}

.lists-anim__map svg {
  display: block;
  width: 100%;
  height: 100%;
}

/* Repère en goutte (pointe en bas, sur le lieu) : tombe quand l'adresse entre dans la liste. */
.lists-anim__pin {
  position: absolute;
  display: grid;
  place-items: center;
  width: 4.6cqw;
  height: 4.6cqw;
  border: 0.35cqw solid rgb(var(--v-theme-pmWhite));
  border-radius: 50% 50% 50% 0;
  background: var(--color);
  color: rgb(var(--v-theme-pmWhite));
  rotate: -45deg;
  translate: -50% -100%;
  box-shadow: var(--pm-shadow-cqw);
  opacity: 0;
  scale: 0;
  transform-origin: 0 100%;
  transition:
    opacity 0.2s ease,
    scale 0.45s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.lists-anim__pin .v-icon {
  width: 1em;
  height: 1em;
  font-size: 2.4cqw;
  rotate: 45deg;
}

.lists-anim__pin--on {
  opacity: 1;
  scale: 1;
}

/* Adresse en tête de liste : son repère grossit et pulse. */
.lists-anim__pin--top {
  z-index: 1;
  scale: 1.3;
  animation: lists-pulse 1.2s ease-out infinite;
}

.lists-anim__pin--leaving {
  opacity: 0;
  transition: opacity 0.6s ease;
}

@keyframes lists-pulse {
  0% {
    box-shadow:
      var(--pm-shadow-cqw);
  }
  100% {
    box-shadow:
      var(--pm-shadow-cqw);
  }
}

/* ---------- Lignes ---------- */
.lists-anim__slot,
.lists-anim__row {
  position: absolute;
  border-radius: 1.6cqw;
}

.lists-anim__slot {
  border: 0.25cqw dashed rgba(var(--v-theme-pmBlack), var(--pm-alpha-12));
}

.lists-anim__row {
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 1.6cqw;
  padding: 0 1.8cqw;
  background: rgb(var(--v-theme-pmWhite));
  box-shadow:
    var(--pm-ring), var(--pm-shadow-cqw);
  opacity: 0;
  scale: 0.7;
  transition:
    top 0.6s cubic-bezier(0.65, 0, 0.35, 1),
    opacity 0.35s ease,
    scale 0.45s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.lists-anim__row--on {
  opacity: 1;
  scale: 1;
}

.lists-anim__row--leaving {
  opacity: 0;
  transition: opacity 0.6s ease;
}

.lists-anim__row-icon {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 5.4cqw;
  height: 5.4cqw;
  border-radius: 1.4cqw;
  background: color-mix(in srgb, var(--color) 14%, rgb(var(--v-theme-pmWhite)));
  color: var(--color);
}

.lists-anim__row-icon .v-icon {
  width: 1em;
  height: 1em;
  font-size: 3cqw;
}

.lists-anim__row-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.lists-anim__row-name {
  overflow: hidden;
  font-size: 2cqw;
  font-weight: 700;
  color: rgb(var(--v-theme-pmInk));
  white-space: nowrap;
  text-overflow: ellipsis;
}

.lists-anim__row-by {
  display: flex;
  align-items: center;
  gap: 0.7cqw;
  font-size: 1.4cqw;
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
}

.lists-anim__row-dot {
  width: 1.4cqw;
  height: 1.4cqw;
  border-radius: 50%;
}

.lists-anim__medal {
  display: grid;
  place-items: center;
  color: rgb(var(--v-theme-pmYellow));
  animation: lists-pop 0.45s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.lists-anim__medal .v-icon {
  width: 1em;
  height: 1em;
  font-size: 3.4cqw;
}

.lists-anim__likes {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 0.5cqw;
  min-width: 6cqw;
  padding: 0.6cqw 1.2cqw;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmRed), var(--pm-alpha-8));
  color: rgb(var(--v-theme-pmRed));
  font-size: 1.7cqw;
  font-weight: 800;
  transition: scale 0.2s ease;
}

.lists-anim__likes .v-icon {
  width: 1em;
  height: 1em;
  font-size: 2cqw;
}

.lists-anim__likes--bump {
  scale: 1.3;
}

@keyframes lists-pop {
  from {
    scale: 0;
  }
  to {
    scale: 1;
  }
}

/* ---------- Contributeurs ---------- */
.lists-anim__person {
  position: absolute;
  z-index: 2;
  translate: -50% -50%;
}

.lists-anim__person-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.6cqw;
  animation: lists-bob 2.6s ease-in-out infinite alternate;
}

.lists-anim__person:nth-of-type(odd) .lists-anim__person-inner {
  animation-delay: -1.3s;
}

@keyframes lists-bob {
  from {
    transform: translateY(-0.6cqw);
  }
  to {
    transform: translateY(0.6cqw);
  }
}

.lists-anim__avatar {
  display: grid;
  place-items: center;
  width: 8cqw;
  height: 8cqw;
  border: 0.5cqw solid rgb(var(--v-theme-pmWhite));
  border-radius: 50%;
  background: var(--color);
  color: rgb(var(--v-theme-pmWhite));
  box-shadow: var(--pm-shadow-cqw);
}

.lists-anim__avatar .v-icon {
  width: 1em;
  height: 1em;
  font-size: 4.4cqw;
}

.lists-anim__name {
  padding: 0.2cqw 1.2cqw;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-pmWhite));
  color: var(--color);
  font-size: 1.5cqw;
  font-weight: 800;
  box-shadow: var(--pm-shadow-cqw);
}

/* ---------- Adresses volantes ---------- */
.lists-anim__fly {
  position: absolute;
  z-index: 3;
  left: var(--fx);
  top: var(--fy);
  translate: 30% -110%;
}

.lists-anim__fly--ready {
  opacity: 1;
  transition: opacity 0.4s ease;
}

.lists-anim__fly--fly {
  left: var(--tx);
  top: var(--ty);
  translate: -50% -50%;
  opacity: 0;
  scale: 0.6;
  transition:
    left 0.7s cubic-bezier(0.55, 0, 0.35, 1),
    top 0.7s cubic-bezier(0.55, 0, 0.35, 1),
    translate 0.7s ease,
    scale 0.7s ease-in,
    opacity 0.2s ease 0.55s;
}

.lists-anim__fly--gone {
  opacity: 0;
  transition: none;
}

.lists-anim__fly-badge {
  display: grid;
  place-items: center;
  width: 5.6cqw;
  height: 5.6cqw;
  border-radius: 50%;
  background: rgb(var(--v-theme-pmWhite));
  color: var(--color);
  box-shadow:
    var(--pm-ring-focus), var(--pm-shadow-cqw);
}

.lists-anim__fly-badge .v-icon {
  width: 1em;
  height: 1em;
  font-size: 3cqw;
}

/* ---------- Cœurs ---------- */
.lists-anim__heart {
  position: absolute;
  z-index: 4;
  left: var(--fx);
  top: var(--fy);
  translate: -50% -50%;
  color: rgb(var(--v-theme-pmRed));
  opacity: 0;
  pointer-events: none;
}

.lists-anim__heart .v-icon {
  width: 1em;
  height: 1em;
  font-size: 4cqw;
  filter: drop-shadow(0 0.4cqw 0.8cqw rgba(var(--v-theme-pmRed), var(--pm-alpha-35)));
}

.lists-anim__heart--fly {
  animation: lists-heart 0.65s cubic-bezier(0.55, 0, 0.35, 1) forwards;
}

@keyframes lists-heart {
  0% {
    left: var(--fx);
    top: var(--fy);
    opacity: 0;
    scale: 0.6;
  }
  20% {
    opacity: 1;
    scale: 1.2;
  }
  85% {
    opacity: 1;
    scale: 0.9;
  }
  100% {
    left: var(--tx);
    top: var(--ty);
    opacity: 0;
    scale: 0.6;
  }
}

/* ---------- Téléphone : tout est plus grand (bloc plus étroit) ---------- */
.lists-anim--phone .lists-anim__title {
  font-size: 4.4cqw;
}

.lists-anim--phone .lists-anim__meta {
  font-size: 2.7cqw;
}

.lists-anim--phone .lists-anim__mini-avatars span {
  width: 3.8cqw;
  height: 3.8cqw;
}

.lists-anim--phone .lists-anim__row-icon {
  width: 8.6cqw;
  height: 8.6cqw;
  border-radius: 2.2cqw;
}

.lists-anim--phone .lists-anim__row-icon .v-icon {
  font-size: 4.8cqw;
}

.lists-anim--phone .lists-anim__row-name {
  font-size: 3.4cqw;
}

.lists-anim--phone .lists-anim__row-by {
  font-size: 2.5cqw;
}

.lists-anim--phone .lists-anim__row-dot {
  width: 2.2cqw;
  height: 2.2cqw;
}

.lists-anim--phone .lists-anim__medal .v-icon {
  font-size: 5.4cqw;
}

.lists-anim--phone .lists-anim__likes {
  min-width: 10cqw;
  font-size: 2.9cqw;
}

.lists-anim--phone .lists-anim__likes .v-icon {
  font-size: 3.4cqw;
}

.lists-anim--phone .lists-anim__avatar {
  width: 12cqw;
  height: 12cqw;
}

.lists-anim--phone .lists-anim__avatar .v-icon {
  font-size: 6.6cqw;
}

.lists-anim--phone .lists-anim__name {
  font-size: 2.6cqw;
}

.lists-anim--phone .lists-anim__fly-badge {
  width: 8.6cqw;
  height: 8.6cqw;
}

.lists-anim--phone .lists-anim__fly-badge .v-icon {
  font-size: 4.6cqw;
}

.lists-anim--phone .lists-anim__heart .v-icon {
  font-size: 6.4cqw;
}

.lists-anim--phone .lists-anim__pin {
  width: 7.4cqw;
  height: 7.4cqw;
  border-width: 0.5cqw;
}

.lists-anim--phone .lists-anim__pin .v-icon {
  font-size: 3.8cqw;
}

.lists-anim--static .lists-anim__person-inner {
  animation: none;
}
</style>
