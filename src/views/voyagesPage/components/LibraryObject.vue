<template>
  <div class="lib-card lib-object" :class="{ 'lib-object--arranging': arranging }" :style="colorStyle">
    <!-- Pas de commentaire avant la racine : élément de vuedraggable (cf. LibraryAlbumCard.vue).
         Objet posé sur la planche, plus petit qu'un album (dessins SVG, couleurs de la palette). Un
         clic ouvre sa fiche. -->
    <v-menu location="top center" :offset="8" :disabled="arranging" max-width="260">
      <template #activator="{ props: menuProps }">
        <button v-bind="menuProps" type="button" class="lib-object__btn" :aria-label="ariaLabel">
          <!-- Médaille sur son présentoir -->
          <svg v-if="object.type === 'medal'" class="lib-object__art" viewBox="0 0 120 210" aria-hidden="true">
            <polygon class="o-ribbon" points="30,8 58,8 68,108 46,116" />
            <polygon class="o-ribbon o-ribbon--back" points="62,8 90,8 74,116 52,108" />
            <polygon class="o-stripe" points="40,8 48,8 57,104 51,106" />
            <polygon class="o-stripe" points="72,8 80,8 69,106 63,104" />
            <circle class="o-metal-dark" cx="60" cy="140" r="46" />
            <circle class="o-metal" cx="60" cy="138" r="43" />
            <circle class="o-ring" cx="60" cy="138" r="35" />
            <path class="o-shine" d="M30 120 A36 36 0 0 1 64 102 A40 40 0 0 0 36 132 Z" />
            <svg x="40" y="118" width="40" height="40" viewBox="0 0 24 24"><path class="o-icon" :d="icon" /></svg>
            <rect class="o-wood" x="28" y="184" width="64" height="8" rx="2" />
            <rect class="o-wood-deep" x="20" y="192" width="80" height="16" rx="3" />
          </svg>

          <!-- Coupe du Défi -->
          <svg v-else-if="object.type === 'cup'" class="lib-object__art" viewBox="0 0 120 210" aria-hidden="true">
            <path class="o-handle" d="M27 62 C4 62 4 104 36 110" />
            <path class="o-handle" d="M93 62 C116 62 116 104 84 110" />
            <path class="o-metal-dark" d="M20 48 H100 C100 104 84 134 60 136 C36 134 20 104 20 48 Z" />
            <path class="o-metal" d="M24 48 H96 C96 100 82 128 60 130 C38 128 24 100 24 48 Z" />
            <rect class="o-metal-dark" x="18" y="42" width="84" height="9" rx="3" />
            <path class="o-shine" d="M32 56 H42 C42 90 50 112 58 124 C42 116 32 92 32 56 Z" />
            <svg x="44" y="64" width="32" height="32" viewBox="0 0 24 24"><path class="o-icon" :d="icon" /></svg>
            <rect class="o-metal-dark" x="53" y="134" width="14" height="26" />
            <path class="o-metal" d="M36 184 C38 168 50 160 60 160 C70 160 82 168 84 184 Z" />
            <rect class="o-wood-deep" x="24" y="184" width="72" height="24" rx="3" />
            <rect class="o-metal-light" x="42" y="191" width="36" height="10" rx="1.5" />
          </svg>

          <!-- Globe sur son pied, cercle méridien doré -->
          <svg v-else-if="object.type === 'globe'" class="lib-object__art" viewBox="0 0 120 210" aria-hidden="true">
            <circle class="o-sea" cx="60" cy="104" r="44" />
            <path class="o-land" d="M34 84 C42 72 56 74 60 82 C64 90 54 96 48 104 C42 112 30 106 28 96 C27 90 30 87 34 84 Z" />
            <path class="o-land" d="M66 70 C76 66 90 74 92 86 C86 90 78 86 72 90 C66 88 62 76 66 70 Z" />
            <path class="o-land" d="M70 104 C80 100 94 106 96 116 C92 130 82 140 74 134 C70 126 76 118 70 112 Z" />
            <path class="o-land" d="M44 126 C50 122 58 128 56 136 C52 142 44 140 42 134 Z" />
            <path class="o-shine" d="M30 92 A34 34 0 0 1 60 66 A40 40 0 0 0 36 108 Z" />
            <path class="o-meridian" d="M60 52 A52 52 0 0 1 60 156" />
            <circle class="o-metal-dark" cx="60" cy="52" r="3.5" />
            <rect class="o-metal-dark" x="56" y="156" width="8" height="18" />
            <path class="o-metal" d="M34 190 C36 178 48 172 60 172 C72 172 84 178 86 190 Z" />
            <rect class="o-wood-deep" x="28" y="190" width="64" height="18" rx="3" />
            <text class="o-count" x="60" y="203" text-anchor="middle">{{ object.countries }}</text>
          </svg>

          <!-- Appareil photo, posé sur la planche, sangle derrière -->
          <svg v-else-if="object.type === 'camera'" class="lib-object__art" viewBox="0 0 120 210" aria-hidden="true">
            <path class="o-strap" d="M14 150 C10 110 30 96 40 132" />
            <path class="o-strap" d="M106 150 C110 110 90 96 80 132" />
            <rect class="o-camera-top" x="38" y="122" width="44" height="18" rx="4" />
            <rect class="o-camera-dark" x="86" y="126" width="12" height="8" rx="2" />
            <rect class="o-camera" x="8" y="134" width="104" height="72" rx="10" />
            <rect class="o-camera-grip" x="8" y="148" width="104" height="12" />
            <circle class="o-camera-dark" cx="60" cy="172" r="30" />
            <circle class="o-metal" cx="60" cy="172" r="24" />
            <circle class="o-lens" cx="60" cy="172" r="17" />
            <circle class="o-shine" cx="54" cy="166" r="6" />
            <circle class="o-flash" cx="96" cy="146" r="5" />
          </svg>

          <!-- Valise couverte d'étiquettes de pays -->
          <svg v-else-if="object.type === 'suitcase'" class="lib-object__art" viewBox="0 0 120 210" aria-hidden="true">
            <path class="o-handle o-handle--leather" d="M44 98 V86 C44 80 76 80 76 86 V98" />
            <rect class="o-case" x="8" y="96" width="104" height="110" rx="10" />
            <rect class="o-case-dark" x="28" y="96" width="9" height="110" />
            <rect class="o-case-dark" x="83" y="96" width="9" height="110" />
            <g v-for="(sticker, i) in stickers" :key="i">
              <rect
                class="o-sticker"
                :style="{ fill: `rgb(var(--v-theme-${sticker.color}))` }"
                :x="sticker.x"
                :y="sticker.y"
                width="34"
                height="20"
                rx="4"
                :transform="`rotate(${sticker.angle} ${sticker.x + 17} ${sticker.y + 10})`"
              />
              <text
                class="o-sticker-text"
                :x="sticker.x + 17"
                :y="sticker.y + 14"
                text-anchor="middle"
                :transform="`rotate(${sticker.angle} ${sticker.x + 17} ${sticker.y + 10})`"
              >
                {{ sticker.text }}
              </text>
            </g>
          </svg>

          <!-- Cadre photo sur son chevalet -->
          <svg v-else-if="object.type === 'frame'" class="lib-object__art" viewBox="0 0 120 210" aria-hidden="true">
            <path class="o-wood-dark" d="M60 120 L84 206 H76 L60 140 Z" />
            <rect class="o-frame" x="10" y="58" width="100" height="136" rx="4" />
            <rect class="o-frame-inner" x="18" y="66" width="84" height="120" rx="2" />
            <image :href="object.url" x="22" y="70" width="76" height="112" preserveAspectRatio="xMidYMid slice" />
            <rect class="o-wood-deep" x="6" y="194" width="108" height="12" rx="3" />
          </svg>

          <!-- Plante en pot -->
          <svg v-else-if="object.type === 'deco' && object.deco === 'plant'" class="lib-object__art" viewBox="0 0 120 210" aria-hidden="true">
            <path class="o-leaf-dark" d="M60 150 C40 120 14 120 8 96 C30 92 54 112 60 150 Z" />
            <path class="o-leaf-dark" d="M60 150 C80 118 106 114 114 90 C90 88 66 110 60 150 Z" />
            <path class="o-leaf" d="M60 152 C46 112 36 86 46 52 C64 76 70 116 60 152 Z" />
            <path class="o-leaf" d="M60 152 C70 116 84 88 104 70 C102 104 80 132 60 152 Z" />
            <path class="o-leaf" d="M60 152 C46 128 24 112 16 74 C38 86 56 116 60 152 Z" />
            <path class="o-stem" d="M60 152 C58 120 52 90 46 56 M60 152 C70 120 84 94 104 72 M60 152 C50 130 32 106 18 76" />
            <path class="o-pot" d="M30 150 H90 L84 206 H36 Z" />
            <rect class="o-pot-rim" x="26" y="146" width="68" height="14" rx="3" />
          </svg>

          <!-- Longue-vue en laiton sur son trépied -->
          <svg v-else class="lib-object__art" viewBox="0 0 120 210" aria-hidden="true">
            <path class="o-tripod" d="M60 122 L22 206 M60 122 L98 206 M60 122 L62 206" />
            <g transform="rotate(-28 60 112)">
              <rect class="o-metal-dark" x="8" y="104" width="34" height="18" rx="3" />
              <rect class="o-metal" x="40" y="106" width="34" height="14" rx="2" />
              <rect class="o-metal-light" x="72" y="108" width="30" height="10" rx="2" />
              <rect class="o-metal-dark" x="100" y="107" width="8" height="12" rx="2" />
              <rect class="o-shine" x="10" y="106" width="30" height="4" rx="2" />
            </g>
            <circle class="o-wood-dark" cx="60" cy="118" r="6" />
          </svg>

        </button>
      </template>
      <div class="lib-object__card">
        <div class="lib-object__title">{{ title }}</div>
        <div class="lib-object__kind">{{ kindLabel }}</div>
        <div v-if="detail" class="lib-object__detail">{{ detail }}</div>
      </div>
    </v-menu>
    <!-- Mode « Ranger » : boutons posés sur l'objet (cf. LibraryShelves.vue). -->
    <div v-if="arranging && $slots.actions" class="lib-object__actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  BADGE_CATEGORY_ICONS,
  BADGE_CATEGORY_NAMES,
  BADGE_CATEGORY_UNIT_LABELS,
  CHALLENGE_ACHIEVEMENT_ICONS
} from '@/constants/badgeDisplay'
import type { BadgeCategory, BadgeTier } from '@/services/usersService'
import { computed } from 'vue'
import type { ILibraryObject } from '../interfaces/ILibraryLayout'

const props = defineProps<{
  object: ILibraryObject
  // Mode « Ranger » : l'objet se déplace, sa fiche ne s'ouvre pas.
  arranging?: boolean
}>()

// Métal par palier (clair, base, sombre) ; coupes, globes, longues-vues en or (laiton).
const METALS: Record<BadgeTier, [string, string, string]> = {
  gold: ['pmGoldLight', 'pmGold', 'pmOchre'],
  silver: ['pmMist', 'pmSilver', 'pmGray'],
  bronze: ['pmTan', 'pmBronze', 'pmUmber']
}
// Couleur du ruban par catégorie de badge.
const RIBBONS: Record<BadgeCategory, string> = {
  addresses: 'pmCoral',
  voyages: 'pmSky',
  geoPhotos: 'pmEmerald',
  addressLists: 'pmLavender'
}
const TIER_NAMES: Record<BadgeTier, string> = { bronze: 'Médaille de bronze', silver: "Médaille d'argent", gold: "Médaille d'or" }
const DECO_NAMES = { plant: 'Plante', spyglass: 'Longue-vue' } as const

const colorStyle = computed(() => {
  const o = props.object
  const [light, base, dark] = METALS[o.type === 'medal' ? o.tier : o.type === 'camera' ? 'silver' : 'gold']
  return {
    '--metal-light': `var(--v-theme-${light})`,
    '--metal': `var(--v-theme-${base})`,
    '--metal-dark': `var(--v-theme-${dark})`,
    '--ribbon': `var(--v-theme-${o.type === 'medal' ? RIBBONS[o.category] : 'pmViolet'})`
  }
})

const icon = computed(() => {
  const o = props.object
  if (o.type === 'medal') return BADGE_CATEGORY_ICONS[o.category]
  if (o.type === 'cup') return CHALLENGE_ACHIEVEMENT_ICONS[o.achievement]
  return ''
})

// Valise : une étiquette par pays (les plus photographiés, 6 au plus), posées de travers.
const STICKER_COLORS = ['pmCream', 'pmSky', 'pmCoral', 'pmYellow', 'pmMint', 'pmLavender']
const STICKER_SPOTS = [
  { x: 14, y: 106, angle: -8 },
  { x: 66, y: 112, angle: 6 },
  { x: 40, y: 136, angle: -4 },
  { x: 12, y: 164, angle: 7 },
  { x: 70, y: 160, angle: -9 },
  { x: 42, y: 182, angle: 3 }
]
const stickers = computed(() => {
  const o = props.object
  if (o.type !== 'suitcase') return []
  const names = o.topCountries.length ? o.topCountries : ['Voyage']
  return names.slice(0, STICKER_SPOTS.length).map((name, i) => ({
    ...STICKER_SPOTS[i]!,
    color: STICKER_COLORS[i % STICKER_COLORS.length]!,
    text: name.normalize('NFD').replace(/[̀-ͯ]/g, '').slice(0, 3).toUpperCase()
  }))
})

const plural = (n: number, word: string) => `${n.toLocaleString('fr-FR')} ${word}${n > 1 ? 's' : ''}`
const countriesList = (names: string[], total: number) =>
  names.length ? ` : ${names.slice(0, 5).join(', ')}${total > Math.min(names.length, 5) ? '…' : ''}` : ''

const title = computed(() => {
  const o = props.object
  switch (o.type) {
    case 'medal':
    case 'cup':
      return o.label
    case 'globe':
      return 'Globe'
    case 'camera':
      return o.model
    case 'suitcase':
      return 'Valise du voyageur'
    case 'frame':
      return 'Cadre photo'
    case 'deco':
      return DECO_NAMES[o.deco]
  }
  return ''
})

const kindLabel = computed(() => {
  const o = props.object
  switch (o.type) {
    case 'medal':
      return `${TIER_NAMES[o.tier]} · ${BADGE_CATEGORY_NAMES[o.category]}`
    case 'cup':
      return 'Coupe du Défi'
    case 'globe':
      return 'Pays visités'
    case 'camera':
      return 'Appareil le plus utilisé'
    case 'suitcase':
      return 'Une étiquette par pays'
    default:
      return 'Déco Premium'
  }
})

const detail = computed(() => {
  const o = props.object
  switch (o.type) {
    case 'medal': {
      const unit = BADGE_CATEGORY_UNIT_LABELS[o.category]
      return o.nextThreshold ? `${o.count} ${unit} — prochain palier : ${o.nextThreshold}` : `${o.count} ${unit} — palier maximum atteint`
    }
    case 'cup':
      return o.description
    case 'globe':
    case 'suitcase':
      return `${plural(o.countries, 'pays visité')}${countriesList(o.topCountries, o.countries)}`
    case 'camera':
      return plural(o.count, 'photo')
    default:
      return ''
  }
})

const ariaLabel = computed(() => `${title.value} (${kindLabel.value})`)
</script>

<style scoped>
/* Même hauteur d'emplacement qu'un album (l'objet est posé en bas, sur la planche), moins large. */
.lib-object {
  position: relative;
  display: flex;
  flex: none;
  flex-direction: column;
  justify-content: flex-end;
  width: calc(var(--lib-card-w, 360px) * 0.42);
  height: var(--lib-card-h, 480px);
}

.lib-object__btn {
  position: relative;
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  transition: transform 0.18s ease;
}

.lib-object__btn:hover {
  transform: translateY(-6px);
}

.lib-object__btn:focus-visible {
  border-radius: var(--pm-radius-sm);
  outline: none;
  box-shadow: var(--pm-ring-focus);
}

.lib-object__art {
  display: block;
  width: 100%;
  height: auto;
  filter: drop-shadow(0 6px 6px rgba(var(--v-theme-pmBlack), var(--pm-alpha-25)));
}

/* Mode « Ranger » : c'est l'emplacement qu'on attrape. */
.lib-object--arranging {
  cursor: grab;
}

.lib-object--arranging .lib-object__btn {
  pointer-events: none;
}

/* ── Couleurs des dessins ── */
.o-ribbon {
  fill: rgb(var(--ribbon));
}

.o-ribbon--back {
  filter: brightness(0.82);
}

.o-stripe {
  fill: rgba(var(--v-theme-pmWhite), var(--pm-alpha-75));
}

.o-metal {
  fill: rgb(var(--metal));
}

.o-metal-dark {
  fill: rgb(var(--metal-dark));
}

.o-metal-light {
  fill: rgb(var(--metal-light));
}

.o-ring {
  fill: none;
  stroke: rgb(var(--metal-light));
  stroke-width: 2.5;
}

.o-shine {
  fill: rgba(var(--v-theme-pmWhite), var(--pm-alpha-35));
}

.o-handle {
  fill: none;
  stroke: rgb(var(--metal-dark));
  stroke-width: 8;
  stroke-linecap: round;
}

.o-handle--leather {
  stroke: rgb(var(--v-theme-pmUmber));
  stroke-width: 7;
}

.o-icon {
  fill: rgb(var(--metal-dark));
}

.o-wood {
  fill: rgb(var(--v-theme-pmWood));
}

.o-wood-dark {
  fill: rgb(var(--v-theme-pmWoodDark));
}

.o-wood-deep {
  fill: rgb(var(--v-theme-pmWoodDeep));
}

.o-sea {
  fill: rgb(var(--v-theme-pmWater));
}

.o-land {
  fill: rgb(var(--v-theme-pmSage));
}

.o-meridian {
  fill: none;
  stroke: rgb(var(--metal));
  stroke-width: 5;
}

.o-count {
  fill: rgb(var(--v-theme-pmGoldLight));
  font-size: var(--pm-text-xs);
  font-weight: 800;
}

.o-strap {
  fill: none;
  stroke: rgb(var(--v-theme-pmUmber));
  stroke-width: 5;
  stroke-linecap: round;
}

.o-camera {
  fill: rgb(var(--v-theme-pmGraphite));
}

.o-camera-top {
  fill: rgb(var(--v-theme-pmSlate));
}

.o-camera-dark {
  fill: rgb(var(--v-theme-pmInk));
}

.o-camera-grip {
  fill: rgba(var(--v-theme-pmBlack), var(--pm-alpha-25));
}

.o-lens {
  fill: rgb(var(--v-theme-pmNavy));
}

.o-flash {
  fill: rgb(var(--v-theme-pmMist));
}

.o-case {
  fill: rgb(var(--v-theme-pmBronze));
}

.o-case-dark {
  fill: rgb(var(--v-theme-pmUmber));
}

.o-sticker {
  stroke: rgba(var(--v-theme-pmBlack), var(--pm-alpha-18));
  stroke-width: 1;
}

.o-sticker-text {
  fill: rgb(var(--v-theme-pmInk));
  font-size: var(--pm-text-2xs);
  font-weight: 800;
  letter-spacing: 0.5px;
}

.o-frame {
  fill: rgb(var(--v-theme-pmWoodDark));
}

.o-frame-inner {
  fill: rgb(var(--v-theme-pmParchment));
}

.o-leaf {
  fill: rgb(var(--v-theme-pmLeaf));
}

.o-leaf-dark {
  fill: rgb(var(--v-theme-pmForest));
}

.o-stem {
  fill: none;
  stroke: rgb(var(--v-theme-pmForestDeep));
  stroke-width: 1.5;
}

.o-pot {
  fill: rgb(var(--v-theme-pmBrick));
}

.o-pot-rim {
  fill: rgb(var(--v-theme-pmRust));
}

.o-tripod {
  fill: none;
  stroke: rgb(var(--v-theme-pmWoodDark));
  stroke-width: 5;
  stroke-linecap: round;
}

/* Boutons du mode « Ranger », au-dessus de l'objet. */
.lib-object__actions {
  position: absolute;
  top: 18%;
  left: 50%;
  z-index: 2;
  transform: translateX(-50%);
}

.lib-object__card {
  padding: 10px 14px;
  border-radius: var(--pm-radius-md);
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-ring), var(--pm-shadow-md);
}

.lib-object__title {
  font-size: var(--pm-text-md);
  font-weight: 700;
}

.lib-object__kind {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  font-size: var(--pm-text-xs);
  font-weight: 600;
}

.lib-object__detail {
  margin-top: 4px;
  font-size: var(--pm-text-sm);
}

@media (prefers-reduced-motion: reduce) {
  .lib-object__btn {
    transition: none;
  }

  .lib-object__btn:hover {
    transform: none;
  }
}
</style>
