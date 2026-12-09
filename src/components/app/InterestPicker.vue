<template>
  <!-- Sélecteur de thèmes (création / modification d'un album) : recherche, catégories en pastilles
       défilantes ("Tous" + 8 catégories), thèmes cochés toujours rappelés en haut (même filtrés). -->
  <div class="interest-picker">
    <v-text-field
      v-model="search"
      :prepend-inner-icon="mdiMagnify"
      placeholder="Rechercher un thème"
      density="compact"
      variant="solo-filled"
      rounded="pill"
      flat
      clearable
      hide-details
      class="interest-picker__search"
    />

    <div v-if="!isSearching" class="interest-picker__categories" role="tablist" aria-label="Catégories de thèmes">
      <button
        v-for="category in categoryTabs"
        :key="category.key"
        type="button"
        role="tab"
        :aria-selected="activeCategory === category.key"
        class="interest-picker__category"
        :class="{ 'interest-picker__category--active': activeCategory === category.key }"
        @click="activeCategory = category.key"
      >
        {{ category.label }}
        <span v-if="selectedCountIn(category.key)" class="interest-picker__category-count">{{ selectedCountIn(category.key) }}</span>
      </button>
    </div>

    <!-- Thèmes cochés, rappelés quel que soit le filtre (un appui les décoche). -->
    <div v-if="selected.length" class="interest-picker__selected">
      <span class="interest-picker__selected-label">
        <template v-if="max">{{ selected.length }} / {{ max }}</template>
        <template v-else>{{ selected.length }} sélectionné{{ selected.length > 1 ? 's' : '' }}</template>
      </span>
      <v-chip
        v-for="interest in selectedInterests"
        :key="interest.value"
        :prepend-icon="interest.icon"
        color="primary"
        variant="flat"
        size="small"
        closable
        @click:close="toggle(interest.value)"
      >
        {{ interest.label }}
      </v-chip>
    </div>

    <p v-if="isFull" class="interest-picker__limit">
      {{ selected.length > max! ? `Maximum ${max} thèmes : retirez-en pour en choisir d'autres.` : `Maximum ${max} thèmes atteint.` }}
    </p>

    <div v-if="visibleInterests.length" class="interest-picker__list" :class="{ 'interest-picker__list--center': center }">
      <v-chip
        v-for="interest in visibleInterests"
        :key="interest.value"
        :prepend-icon="interest.icon"
        :variant="selected.includes(interest.value) ? 'flat' : 'outlined'"
        :color="selected.includes(interest.value) ? 'primary' : undefined"
        :disabled="isFull && !selected.includes(interest.value)"
        size="small"
        class="cursor-pointer"
        @click="toggle(interest.value)"
      >
        {{ interest.label }}
      </v-chip>
    </div>
    <div v-else class="interest-picker__empty">Aucun thème ne correspond à « {{ search }} ».</div>
  </div>
</template>

<script setup lang="ts">
import { INTEREST_CATEGORIES, PHOTOGRAPHY_INTERESTS, getInterestByValue, type IPhotographyInterest } from '@/constants/photographyInterests'
import { mdiMagnify } from '@mdi/js'
import { computed, ref } from 'vue'

// `center` : thèmes centrés (étape dédiée de la création d'album) plutôt qu'alignés à gauche.
// `max` : nombre maximal de thèmes (albums : MAX_ALBUM_TAGS) ; au-delà, les autres sont grisés.
const props = defineProps<{ center?: boolean; max?: number }>()
const selected = defineModel<string[]>({ required: true })

const ALL = 'all'
const search = ref<string | null>('')
const activeCategory = ref(ALL)

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

const byLabel = (a: IPhotographyInterest, b: IPhotographyInterest) => a.label.localeCompare(b.label, 'fr')

const categoryTabs = [{ key: ALL, label: 'Tous', values: [] as string[] }, ...INTEREST_CATEGORIES]
const isSearching = computed(() => !!search.value?.trim())

// Recherche : sur tous les thèmes ; sinon, ceux de la catégorie choisie. Ordre alphabétique.
const visibleInterests = computed(() => {
  if (isSearching.value) {
    const q = normalize(search.value!.trim())
    return PHOTOGRAPHY_INTERESTS.filter((i) => normalize(i.label).includes(q)).sort(byLabel)
  }
  if (activeCategory.value === ALL) return [...PHOTOGRAPHY_INTERESTS].sort(byLabel)
  const values = INTEREST_CATEGORIES.find((c) => c.key === activeCategory.value)?.values ?? []
  return values.map(getInterestByValue).filter((i): i is IPhotographyInterest => !!i).sort(byLabel)
})

const selectedInterests = computed(() =>
  selected.value.map(getInterestByValue).filter((i): i is IPhotographyInterest => !!i)
)

const selectedCountIn = (key: string) => {
  if (key === ALL) return 0
  const values = INTEREST_CATEGORIES.find((c) => c.key === key)?.values ?? []
  return selected.value.filter((v) => values.includes(v)).length
}

const isFull = computed(() => !!props.max && selected.value.length >= props.max)

const toggle = (value: string) => {
  if (selected.value.includes(value)) {
    selected.value = selected.value.filter((v) => v !== value)
  } else if (!isFull.value) {
    selected.value = [...selected.value, value]
  }
}
</script>

<style scoped>
.interest-picker {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

/* Catégories : une ligne de pastilles qui défile horizontalement. */
.interest-picker__categories {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding-bottom: 2px;
  scrollbar-width: none;
}

.interest-picker__categories::-webkit-scrollbar {
  display: none;
}

.interest-picker__category {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border: 1px solid rgba(var(--v-border-color), 0.2);
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-surface));
  color: inherit;
  font-size: var(--pm-text-sm);
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background 0.15s ease,
    border-color 0.15s ease;
}

.interest-picker__category--active {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
}

.interest-picker__category-count {
  min-width: 18px;
  padding: 0 5px;
  border-radius: var(--pm-radius-pill);
  font-size: var(--pm-text-2xs);
  line-height: 18px;
  text-align: center;
  color: rgb(var(--v-theme-pmWhite));
  background: rgb(var(--v-theme-primary));
}

.interest-picker__selected {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 10px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.interest-picker__limit {
  margin: 0;
  font-size: var(--pm-text-xs);
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.interest-picker__selected-label {
  margin-right: 4px;
  font-size: var(--pm-text-xs);
  font-weight: 700;
  color: rgb(var(--v-theme-primaryText));
}

.interest-picker__list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.interest-picker__list--center {
  justify-content: center;
}

.interest-picker__empty {
  padding: 12px 0;
  font-size: var(--pm-text-md);
  text-align: center;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
