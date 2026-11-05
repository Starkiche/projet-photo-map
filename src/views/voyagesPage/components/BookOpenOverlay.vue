<template>
  <Teleport to="body">
    <div class="book-overlay" :class="{ 'book-overlay--visible': visible }" :style="colorVars">
      <div class="book-scene" :class="[`book-scene--${style}`, { 'book-scene--entered': entered, 'book-scene--released': released }]">
        <!-- Spine fixe -->
        <div class="book-scene__spine" />

        <!-- Zone perspective -->
        <div class="book-scene__perspective">
          <!-- Page intérieure (visible quand la couverture s'ouvre) -->
          <div class="book-inner">
            <div class="book-inner__content">
              <div class="book-inner__title">{{ title }}</div>
              <div class="book-inner__country">{{ country }}</div>
              <v-progress-circular indeterminate color="primary" size="36" class="mt-6" />
            </div>
          </div>

          <!-- Ce qui tient le livre fermé (élastique, fermoir, ficelle) : se défait avant l'ouverture. -->
          <div v-if="style === 'elastic'" class="ov-deco ov-deco--elastic" />
          <div v-if="style === 'elastic'" class="ov-deco ov-deco--ribbon" />
          <div v-else-if="style === 'antique'" class="ov-deco ov-deco--clasp" />
          <div v-else-if="style === 'kraft'" class="ov-deco ov-deco--twine" />

          <!-- Couverture rotative -->
          <div class="book-cover" :class="{ 'book-cover--open': isOpen }">
            <!-- Face avant : photo (livres), ou cuir + médaillon (carnet de voyage) -->
            <div v-if="style === 'travelbook'" class="book-cover__front book-cover__front--travelbook">
              <div class="tb-eyebrow">Carnet de voyage</div>
              <div class="tb-title">{{ title }}</div>
              <div class="tb-medallion"><img :src="picture" :alt="title" /></div>
              <div class="tb-dates">{{ dates }}</div>
              <div class="book-cover__fold" />
            </div>
            <div v-else class="book-cover__front">
              <img :src="picture" class="book-cover__img" :alt="title" />
              <div class="book-cover__front-overlay">
                <span class="book-cover__country-chip">{{ country }}</span>
                <div class="book-cover__bottom">
                  <div class="book-cover__title">{{ title }}</div>
                  <div class="book-cover__dates">{{ dates }}</div>
                </div>
              </div>
              <!-- Pli de reliure -->
              <div class="book-cover__fold" />
            </div>
            <!-- Coins en laiton / trous de spirale : sur la couverture (tournent avec elle). -->
            <template v-if="style === 'antique'">
              <span class="ov-corner ov-corner--tr" />
              <span class="ov-corner ov-corner--br" />
            </template>
            <span v-else-if="style === 'spiral'" class="ov-holes" />
            <!-- Face arrière (blanc) -->
            <div class="book-cover__back" />
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

const props = defineProps<{
  picture: string
  title: string
  country: string
  dates?: string
  spineColor?: string
  // Design de l'album (constants/albumCardStyles.ts) : le livre de l'animation lui ressemble.
  cardStyle?: string
}>()

const style = computed(() => props.cardStyle || 'classic')
// Élastique, fermoir ou ficelle à défaire avant d'ouvrir : l'ouverture attend un peu.
const hasLatch = computed(() => ['elastic', 'antique', 'kraft'].includes(style.value))

const colorVars = computed(() => ({
  '--book-spine-color': props.spineColor || 'var(--book-spine-color)'
}))

const emit = defineEmits<{ done: [] }>()

const visible = ref(false)
const entered = ref(false)
const isOpen = ref(false)
const released = ref(false)

onMounted(() => {
  const openAt = hasLatch.value ? 750 : 350
  requestAnimationFrame(() => {
    visible.value = true
    setTimeout(() => { entered.value = true }, 50)
    setTimeout(() => { released.value = true }, 380)
    setTimeout(() => { isOpen.value = true }, openAt)
    setTimeout(() => { emit('done') }, openAt + 1300 + 250)
  })
})
</script>

<style scoped>
/* ── Backdrop ────────────────────────────────────── */
.book-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: rgba(var(--v-theme-pmBlack), 0);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.3s ease;
  pointer-events: none;
}

.book-overlay--visible {
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-75));
  pointer-events: auto;
}

/* ── Scène (le livre en entier) ──────────────────── */
.book-scene {
  display: flex;
  align-items: stretch;
  width: 68vw;
  height: 76vh;
  max-width: 960px;
  opacity: 0;
  transform: scale(0.88);
  transition:
    opacity 0.35s ease,
    transform 0.35s ease;
  filter: drop-shadow(0 24px 48px rgba(var(--v-theme-pmBlack), var(--pm-alpha-60)));
}

.book-scene--entered {
  opacity: 1;
  transform: scale(1);
}

/* ── Spine ───────────────────────────────────────── */
.book-scene__spine {
  width: 40px;
  flex-shrink: 0;
  border-radius: var(--pm-radius-sm) 0 0 var(--pm-radius-sm);
  background-color: var(--book-spine-color);
  background-image: linear-gradient(to right, rgba(var(--v-theme-pmBlack), var(--pm-alpha-50)), rgba(var(--v-theme-pmBlack), var(--pm-alpha-8)));
  z-index: 2;
}

/* ── Perspective wrapper ─────────────────────────── */
.book-scene__perspective {
  flex: 1;
  position: relative;
  perspective: 2800px;
  perspective-origin: left center;
}

/* ── Page intérieure ─────────────────────────────── */
.book-inner {
  position: absolute;
  inset: 0;
  background: rgb(var(--v-theme-pmPaper));
  border-radius: 0 var(--pm-radius-md) var(--pm-radius-md) 0;
  border: 2px solid var(--book-spine-color);
  border-left: none;
  display: flex;
  align-items: center;
  justify-content: center;
}

.book-inner__content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 32px;
  text-align: center;
}

.book-inner__title {
  font-size: var(--pm-text-3xl);
  font-weight: 700;
  color: var(--book-spine-color);
  line-height: 1.2;
}

.book-inner__country {
  font-size: var(--pm-text-lg);
  font-weight: 500;
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
  text-transform: uppercase;
  letter-spacing: 0.1em;
}

/* ── Couverture rotative ─────────────────────────── */
.book-cover {
  position: absolute;
  inset: 0;
  transform-style: preserve-3d;
  transform-origin: left center;
  transform: rotateY(0deg);
  transition: transform 1.3s cubic-bezier(0.77, 0, 0.175, 1);
  z-index: 1;
}

.book-cover--open {
  transform: rotateY(-180deg);
}

/* Face avant */
.book-cover__front {
  position: absolute;
  inset: 0;
  backface-visibility: hidden;
  border-radius: 0 var(--pm-radius-md) var(--pm-radius-md) 0;
  overflow: hidden;
  border: 2px solid var(--book-spine-color);
  border-left: none;
}

.book-cover__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.book-cover__front-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(to bottom, rgba(var(--v-theme-pmBlack), var(--pm-alpha-18)) 0%, rgba(var(--v-theme-pmBlack), 0) 35%, rgba(var(--v-theme-pmBlack), var(--pm-alpha-60)) 100%);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 20px 24px;
}

.book-cover__country-chip {
  align-self: flex-start;
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-90));
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-75));
  font-size: var(--pm-text-2xs);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  padding: 4px 10px;
  border-radius: var(--pm-radius-md);
}

.book-cover__bottom {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.book-cover__title {
  font-size: var(--pm-text-3xl);
  font-weight: 700;
  color: white;
  text-shadow: 0 2px 8px rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
  line-height: 1.2;
}

.book-cover__dates {
  font-size: var(--pm-text-lg);
  color: rgba(var(--v-theme-pmWhite), var(--pm-alpha-90));
  text-shadow: 0 1px 4px rgba(var(--v-theme-pmBlack), var(--pm-alpha-35));
}

/* Pli de reliure sur la face avant */
.book-cover__fold {
  position: absolute;
  top: 0;
  left: 0;
  width: 28px;
  height: 100%;
  background: linear-gradient(to right, rgba(var(--v-theme-pmBlack), var(--pm-alpha-25)), transparent);
  pointer-events: none;
}

/* Face arrière */
.book-cover__back {
  position: absolute;
  inset: 0;
  background: rgb(var(--v-theme-pmParchment));
  border-radius: 0 var(--pm-radius-md) var(--pm-radius-md) 0;
  backface-visibility: hidden;
  transform: rotateY(180deg);
  border: 2px solid var(--book-spine-color);
  border-right: none;
}

@media (max-width: 600px) {
  .book-scene {
    width: 90vw;
    height: 400px;
  }

  .book-inner__title {
    font-size: var(--pm-text-xl);
  }

  .book-cover__title {
    font-size: var(--pm-text-xl);
  }

  .book-cover__dates {
    font-size: var(--pm-text-sm);
  }
}

/* ══ Variantes (constants/albumCardStyles.ts) : mêmes matières que la carte de l'album ══════════ */
.book-scene {
  /* Grain : petite image toute prête (un filtre SVG de bruit était recalculé pour chaque carte, coûteux au défilement). */
  --grain: url('@/assets/images/grain.png');
  --linen: repeating-linear-gradient(0deg, rgba(var(--v-theme-pmWhite), var(--pm-alpha-8)) 0 1px, transparent 1px 3px),
    repeating-linear-gradient(90deg, rgba(var(--v-theme-pmBlack), var(--pm-alpha-12)) 0 1px, transparent 1px 3px);
  --brass: linear-gradient(135deg, rgb(var(--v-theme-pmHoney)) 0%, rgb(var(--v-theme-pmGold)) 38%, rgb(var(--v-theme-pmBronze)) 62%, rgb(var(--v-theme-pmGoldLight)) 100%);
  --kraft-color: rgb(var(--v-theme-pmBronze));
}

.ov-deco,
.ov-corner,
.ov-holes {
  position: absolute;
  pointer-events: none;
}

/* Posés sur la couverture en 3D : un cheveu devant elle, cachés une fois retournée. */
.ov-corner,
.ov-holes {
  transform: translateZ(1px);
  backface-visibility: hidden;
}

/* Couverture encadrée : bordure épaisse dans la matière, photo dans le cadre. */
.book-scene--leather .book-cover__front,
.book-scene--antique .book-cover__front,
.book-scene--cloth .book-cover__front,
.book-scene--kraft .book-cover__front,
.book-scene--elastic .book-cover__front {
  border: 16px solid transparent;
  border-left: none;
}

/* ── Cuir cousu ── */
.book-scene--leather .book-scene__spine,
.book-scene--travelbook .book-scene__spine {
  background-image: var(--grain), linear-gradient(to right, rgba(var(--v-theme-pmBlack), var(--pm-alpha-50)), rgba(var(--v-theme-pmBlack), var(--pm-alpha-12)));
  box-shadow: inset -6px 0 0 -4.5px rgba(var(--v-theme-pmCream), var(--pm-alpha-75));
}

.book-scene--leather .book-cover__front,
.book-scene--travelbook .book-cover__front {
  border: none;
  background:
    var(--grain),
    linear-gradient(160deg, rgba(var(--v-theme-pmWhite), var(--pm-alpha-18)), rgba(var(--v-theme-pmBlack), var(--pm-alpha-25))),
    var(--book-spine-color);
  outline: 2px dashed rgba(var(--v-theme-pmCream), var(--pm-alpha-75));
  outline-offset: -9px;
}

.book-scene--leather .book-cover__front {
  border: 16px solid transparent;
  border-left: none;
}

.book-scene--leather .book-cover__back,
.book-scene--antique .book-cover__back,
.book-scene--travelbook .book-cover__back {
  border: 10px solid var(--book-spine-color);
  border-right: none;
}

/* ── Carnet à élastique ── */
.book-scene--elastic .book-scene__spine {
  width: 26px;
  border-radius: var(--pm-radius-xl) 0 0 var(--pm-radius-xl);
  background-image: var(--grain), linear-gradient(to right, rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)), rgba(var(--v-theme-pmBlack), var(--pm-alpha-4)));
}

.book-scene--elastic .book-cover__front,
.book-scene--elastic .book-cover__back,
.book-scene--elastic .book-inner {
  border-radius: 0 var(--pm-radius-xl) var(--pm-radius-xl) 0;
}

.book-scene--elastic .book-cover__front {
  background: var(--grain), var(--book-spine-color);
}

.book-scene--elastic .book-inner {
  background: rgb(var(--v-theme-pmParchment));
}

.ov-deco--elastic {
  top: -8px;
  bottom: -8px;
  right: 44px;
  width: 18px;
  z-index: 3;
  border-radius: var(--pm-radius-xs);
  background:
    linear-gradient(to right, rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)), rgba(var(--v-theme-pmWhite), var(--pm-alpha-18)) 45%, rgba(var(--v-theme-pmBlack), var(--pm-alpha-35))),
    repeating-linear-gradient(to bottom, rgba(var(--v-theme-pmWhite), var(--pm-alpha-12)) 0 2px, transparent 2px 4px),
    color-mix(in srgb, var(--book-spine-color) 45%, rgb(var(--v-theme-pmBlack)));
  box-shadow: var(--pm-shadow-strong);
  transition:
    transform 0.4s cubic-bezier(0.5, 0, 0.75, 0),
    opacity 0.4s ease;
}

/* L'élastique glisse hors du carnet avant l'ouverture. */
.book-scene--released .ov-deco--elastic {
  transform: translateX(90px) scaleY(1.04);
  opacity: 0;
}

.ov-deco--ribbon {
  top: calc(100% - 10px);
  left: 25%;
  width: 22px;
  height: 64px;
  z-index: 0;
  background: linear-gradient(to right, rgb(var(--v-theme-pmOchre)), rgb(var(--v-theme-pmGoldLight)) 50%, rgb(var(--v-theme-pmOchre)));
  clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 78%, 0 100%);
}

/* ── Livre ancien ── */
.book-scene--antique .book-scene__spine {
  background-image:
    repeating-linear-gradient(to bottom, transparent 0 70px, rgba(var(--v-theme-pmBlack), var(--pm-alpha-50)) 70px 73px, rgba(var(--v-theme-pmWhite), var(--pm-alpha-25)) 73px 79px, rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)) 79px 82px),
    linear-gradient(to right, transparent 5px, rgba(var(--v-theme-pmGoldLight), var(--pm-alpha-90)) 5px 7px, transparent 7px calc(100% - 7px), rgba(var(--v-theme-pmGoldLight), var(--pm-alpha-90)) calc(100% - 7px) calc(100% - 5px), transparent 0),
    var(--grain),
    linear-gradient(to right, rgba(var(--v-theme-pmBlack), var(--pm-alpha-50)), rgba(var(--v-theme-pmBlack), var(--pm-alpha-12)));
}

.book-scene--antique .book-cover__front {
  border-radius: 0 var(--pm-radius-sm) var(--pm-radius-sm) 0;
  background:
    var(--grain),
    linear-gradient(160deg, rgba(var(--v-theme-pmWhite), var(--pm-alpha-12)), rgba(var(--v-theme-pmBlack), var(--pm-alpha-35))),
    var(--book-spine-color);
  outline: 1.5px solid rgba(var(--v-theme-pmGoldLight), var(--pm-alpha-90));
  outline-offset: -8px;
}

.book-scene--antique .book-inner {
  background: rgb(var(--v-theme-pmCream));
  border-radius: 0 var(--pm-radius-sm) var(--pm-radius-sm) 0;
  box-shadow:
    6px 0 0 rgb(var(--v-theme-pmGoldLight)),
    11px 0 0 rgb(var(--v-theme-pmGold));
}

.book-scene--antique .book-inner__title,
.book-scene--antique .book-cover__title {
  font-family: Georgia, 'Times New Roman', serif;
}

.ov-corner {
  right: 0;
  width: 52px;
  height: 52px;
  z-index: 2;
  background: var(--brass);
}

.ov-corner--tr {
  top: 0;
  border-top-right-radius: 8px;
  clip-path: polygon(0 0, 100% 0, 100% 100%);
}

.ov-corner--br {
  bottom: 0;
  border-bottom-right-radius: 8px;
  clip-path: polygon(100% 0, 100% 100%, 0 100%);
}

/* Fermoir en laiton : se détache avant l'ouverture. */
.ov-deco--clasp {
  right: -26px;
  top: calc(50% - 30px);
  width: 52px;
  height: 60px;
  z-index: 3;
  border-radius: var(--pm-radius-sm);
  background: radial-gradient(circle at 70% 50%, rgb(var(--v-theme-pmUmber)) 0 6px, transparent 7px), var(--brass);
  box-shadow:
    var(--pm-ring-focus), var(--pm-shadow-strong);
  transition:
    transform 0.35s ease,
    opacity 0.35s ease;
}

.book-scene--released .ov-deco--clasp {
  transform: translateX(40px) rotate(18deg);
  opacity: 0;
}

/* ── Carnet à spirale ── */
.book-scene--spiral .book-scene__spine {
  width: 34px;
  border-radius: 0;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='34' height='26'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='0' y2='1'%3E%3Cstop offset='0' stop-color='%23fafafa'/%3E%3Cstop offset='.45' stop-color='%23b5b5b5'/%3E%3Cstop offset='1' stop-color='%23505050'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect x='5' y='9' width='34' height='8' rx='4' fill='url(%23g)'/%3E%3C/svg%3E")
    0 0 / 34px 26px repeat-y;
}

.book-scene--spiral .book-cover__front {
  border: 2px solid rgb(var(--v-theme-pmSilver));
  border-left: 18px solid var(--book-spine-color);
  border-radius: 0 var(--pm-radius-md) var(--pm-radius-md) 0;
}

.ov-holes {
  top: 0;
  bottom: 0;
  left: 3px;
  width: 11px;
  z-index: 2;
  background: radial-gradient(circle at 50% 50%, rgb(var(--v-theme-pmGraphite)) 0 4px, rgba(var(--v-theme-pmBlack), var(--pm-alpha-25)) 4.6px, transparent 5.4px) 0 0 / 11px 26px repeat-y;
}

.book-scene--spiral .book-inner,
.book-scene--spiral .book-cover__back {
  border: 2px solid rgb(var(--v-theme-pmSilver));
  border-left: none;
  background: repeating-linear-gradient(to bottom, rgb(var(--v-theme-pmWhite)) 0 31px, rgba(var(--v-theme-pmMapBlue), var(--pm-alpha-18)) 31px 32px), rgb(var(--v-theme-pmWhite));
}

.book-scene--spiral .book-cover__back {
  border-left: 2px solid rgb(var(--v-theme-pmSilver));
  border-right: none;
}

/* ── Toile reliée ── */
.book-scene--cloth .book-scene__spine {
  background-image: var(--linen), linear-gradient(to right, rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)), rgba(var(--v-theme-pmBlack), var(--pm-alpha-8)));
}

.book-scene--cloth .book-cover__front {
  background:
    var(--linen),
    linear-gradient(160deg, rgba(var(--v-theme-pmWhite), var(--pm-alpha-12)), rgba(var(--v-theme-pmBlack), var(--pm-alpha-18))),
    var(--book-spine-color);
  outline: 1px solid rgba(var(--v-theme-pmWhite), var(--pm-alpha-35));
  outline-offset: -6px;
}

/* ── Kraft & ficelle ── */
.book-scene--kraft .book-scene__spine {
  background-color: rgb(var(--v-theme-pmBronze));
  background-image:
    linear-gradient(to bottom, transparent 30px, var(--book-spine-color) 30px 70px, transparent 70px),
    var(--grain),
    linear-gradient(to right, rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)), rgba(var(--v-theme-pmBlack), var(--pm-alpha-4)));
}

.book-scene--kraft .book-cover__front {
  border-radius: 0 var(--pm-radius-sm) var(--pm-radius-sm) 0;
  background:
    var(--grain),
    repeating-linear-gradient(80deg, rgba(var(--v-theme-pmWhite), var(--pm-alpha-4)) 0 1px, transparent 1px 7px),
    var(--kraft-color);
}

.book-scene--kraft .book-inner {
  background: rgb(var(--v-theme-pmCream));
  border-color: rgb(var(--v-theme-pmBronze));
}

.book-scene--kraft .book-cover__back {
  background: rgb(var(--v-theme-pmCream));
  border-color: rgb(var(--v-theme-pmBronze));
}

/* Ficelle : se dénoue (remonte et disparaît) avant l'ouverture. */
.ov-deco--twine {
  top: -10px;
  bottom: -10px;
  right: 60px;
  width: 8px;
  z-index: 3;
  border-radius: var(--pm-radius-xs);
  background: repeating-linear-gradient(160deg, rgb(var(--v-theme-pmTan)) 0 3px, rgb(var(--v-theme-pmBronze)) 3px 6px);
  box-shadow: var(--pm-shadow-strong);
  transform-origin: top center;
  transition:
    transform 0.4s ease,
    opacity 0.4s ease;
}

.book-scene--released .ov-deco--twine {
  transform: scaleY(0);
  opacity: 0;
}

/* ── Carnet de voyage : cuir, titre doré, photo en médaillon ── */
.book-cover__front--travelbook {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  padding: 32px;
  text-align: center;
}

.tb-eyebrow,
.tb-title,
.tb-dates {
  color: rgb(var(--v-theme-pmHoney));
  text-shadow:
    0 1px 0 rgba(var(--v-theme-pmBlack), var(--pm-alpha-50)),
    0 -1px 0 rgba(var(--v-theme-pmWhite), var(--pm-alpha-12));
}

.tb-eyebrow {
  font-size: var(--pm-text-sm);
  font-weight: 800;
  letter-spacing: 0.3em;
  text-transform: uppercase;
}

.tb-title {
  font-family: Georgia, 'Times New Roman', serif;
  font-size: var(--pm-text-4xl);
  font-weight: 700;
  line-height: 1.1;
}

.tb-medallion {
  width: min(42%, 260px);
  aspect-ratio: 1;
  border-radius: 50%;
  overflow: hidden;
  border: 4px solid rgb(var(--v-theme-pmHoney));
  box-shadow:
    var(--pm-ring-focus), var(--pm-shadow-strong);
}

.tb-medallion img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.tb-dates {
  font-size: var(--pm-text-lg);
  font-weight: 700;
}

.book-scene--travelbook .book-inner {
  background: repeating-linear-gradient(to bottom, transparent 0 31px, rgba(var(--v-theme-pmBlue), var(--pm-alpha-18)) 31px 32px), rgb(var(--v-theme-pmParchment));
}

@media (max-width: 600px) {
  .book-scene--leather .book-cover__front,
  .book-scene--antique .book-cover__front,
  .book-scene--cloth .book-cover__front,
  .book-scene--kraft .book-cover__front,
  .book-scene--elastic .book-cover__front {
    border-width: 10px;
    border-left: none;
  }

  .tb-title {
    font-size: var(--pm-text-2xl);
  }
}

@media (prefers-reduced-motion: reduce) {
  .ov-deco {
    transition: none;
  }
}
</style>
