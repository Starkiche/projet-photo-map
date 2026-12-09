<template>
  <!-- Profil d'un autre, sous la bio : quel voyageur c'est, d'un coup d'œil. Trois chiffres qui montent
       (pays, villes, depuis quand), puis ses pays en drapeaux, sur une rangée qui défile. Les pays
       que le visiteur a aussi visités sont marqués d'un point. -->
  <section v-if="countries.length || overview.cityCount" class="passport" aria-label="Pays et villes">
    <div class="passport__figures">
      <div class="passport__figure">
        <span class="passport__value">{{ countryDisplay.toLocaleString('fr-FR') }}</span>
        <span class="passport__label">pays</span>
      </div>
      <div class="passport__figure">
        <span class="passport__value">{{ cityDisplay.toLocaleString('fr-FR') }}</span>
        <span class="passport__label">{{ overview.cityCount > 1 ? 'villes' : 'ville' }}</span>
      </div>
      <div v-if="overview.sinceYear" class="passport__figure">
        <span class="passport__value">{{ overview.sinceYear }}</span>
        <span class="passport__label">premier voyage</span>
      </div>
    </div>

    <ul v-if="countries.length" class="passport__flags">
      <li
        v-for="(country, i) in countries"
        :key="country.name"
        class="passport__flag"
        :class="{ 'passport__flag--common': country.common }"
        :style="{ animationDelay: `${Math.min(i, 12) * 50}ms` }"
        :title="country.common ? `${country.name} — vous y êtes allé aussi` : country.name"
      >
        <img v-if="country.code" :src="getFlagUrl(country.code)" :alt="''" class="passport__flag-img" />
        <v-icon v-else :icon="mdiEarth" size="16" />
        <span class="passport__flag-name">{{ country.name }}</span>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { useCountUp } from '@/composables/utils/useCountUp'
import { useCountryCodes } from '@/composables/utils/useCountryCodes'
import { getFlagUrl, normalizeCountryName } from '@/helpers/Flag.helper'
import type { ProfileOverview } from '@/services/usersService'
import { mdiEarth } from '@mdi/js'
import { computed } from 'vue'

const props = defineProps<{ overview: ProfileOverview }>()

const { codeOf } = useCountryCodes()

const commonKeys = computed(() => new Set((props.overview.social?.commonCountries ?? []).map(normalizeCountryName)))

const countries = computed(() =>
  props.overview.countries.map((c) => ({
    name: c.name,
    code: codeOf(c.name),
    common: commonKeys.value.has(normalizeCountryName(c.name))
  }))
)

const countryDisplay = useCountUp(computed(() => props.overview.countries.length))
const cityDisplay = useCountUp(computed(() => props.overview.cityCount))
</script>

<style scoped>
.passport {
  margin-top: 22px;
  padding: 16px 0 4px;
  border-top: 1px dashed rgba(var(--v-theme-on-surface), var(--pm-alpha-18));
}

.passport__figures {
  display: flex;
  gap: 28px;
}

.passport__figure {
  display: flex;
  flex-direction: column;
}

.passport__value {
  font-size: var(--pm-text-2xl);
  font-weight: 800;
  line-height: 1.1;
  color: rgb(var(--v-theme-primaryText));
  font-variant-numeric: tabular-nums;
}

.passport__label {
  font-size: var(--pm-text-xs);
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

/* Drapeaux : une rangée qui défile, en pastilles. */
.passport__flags {
  display: flex;
  gap: 8px;
  margin: 14px 0 0;
  padding: 2px 0 6px;
  overflow-x: auto;
  list-style: none;
  scrollbar-width: thin;
}

.passport__flag {
  position: relative;
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 7px;
  padding: 5px 12px 5px 6px;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-surface));
  font-size: var(--pm-text-sm);
  font-weight: 600;
  white-space: nowrap;
  animation: passport-flag-in 0.4s ease both;
}

/* Pays en commun avec le visiteur : contour et point de la couleur principale. */
.passport__flag--common {
  border-color: rgba(var(--v-theme-primary), var(--pm-alpha-50));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.passport__flag--common::after {
  content: '';
  position: absolute;
  top: -2px;
  right: -2px;
  width: 9px;
  height: 9px;
  border: 2px solid rgb(var(--v-theme-surface));
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
}

.passport__flag-img {
  width: 22px;
  height: 16px;
  border-radius: var(--pm-radius-xs);
  object-fit: cover;
  box-shadow: 0 0 0 1px rgba(var(--v-theme-pmBlack), var(--pm-alpha-8));
}

@keyframes passport-flag-in {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .passport__flag {
    animation: none;
  }
}

/* Téléphone : chiffres centrés ; la rangée de drapeaux va jusqu'aux bords de l'écran. */
@media (max-width: 559px) {
  .passport__figures {
    justify-content: center;
  }

  .passport__figure {
    align-items: center;
  }

  .passport__flags {
    margin-inline: -16px;
    padding-inline: 16px;
    scrollbar-width: none;
  }

  .passport__flags::-webkit-scrollbar {
    display: none;
  }
}
</style>
