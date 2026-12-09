<template>
  <!-- Saisie des tags : pastilles dans le champ, validées par Entrée, virgule ou le bouton « + »
       (mobile) ; Retour arrière retire la dernière. Sous le champ : tags connus qui correspondent à la
       saisie (avec leur nombre de photos) et, pour un tag presque identique à un tag existant
       (« plages » / « plage »), proposition d'utiliser celui-ci. Tout est dans le flux de la page
       (pas de menu flottant) : rien n'est coupé dans la feuille du bas sur mobile ni caché par le clavier. -->
  <div class="tag-input-root">
    <!-- Clic dans le cadre = focus sur le champ (le champ lui-même est accessible au clavier). -->
    <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/no-static-element-interactions -->
    <div class="tag-input" :class="{ 'tag-input--focused': focused, 'tag-input--error': !!error }" @click="focus()">
      <span v-for="tag in modelValue" :key="tag" class="tag-input__chip">
        {{ tag }}
        <button
          type="button"
          class="tag-input__chip-remove"
          :aria-label="`Retirer le tag ${tag}`"
          @mousedown.prevent
          @click.stop="remove(tag)"
        >
          <v-icon :icon="mdiClose" size="14" />
        </button>
      </span>
      <input
        ref="inputEl"
        v-model="text"
        class="tag-input__field"
        type="text"
        :placeholder="modelValue.length ? '' : placeholder"
        :aria-label="placeholder"
        :maxlength="MAX_PHOTO_TAG_LENGTH + 10"
        autocomplete="off"
        autocapitalize="none"
        autocorrect="off"
        spellcheck="false"
        enterkeyhint="done"
        role="combobox"
        :aria-expanded="matches.length > 0"
        :aria-controls="listboxId"
        @focus="focused = true"
        @blur="onBlur"
        @keydown="onKeydown"
        @input="onInput"
      />
      <PmIconBtn
        v-if="text.trim()"
        :icon="mdiPlus"
        label="Ajouter ce tag"
        size="sm"
        variant="solid"
        class="tag-input__add"
        @mousedown.prevent
        @click.stop="commit()"
      />
    </div>

    <div class="tag-input__meta">
      <span v-if="error" class="tag-input__error" role="alert">{{ error }}</span>
      <span v-else class="tag-input__hint">{{ hint }}</span>
      <span
        v-if="showCounter"
        class="tag-input__counter"
        :class="{ 'tag-input__counter--full': modelValue.length >= max }"
      >
        {{ modelValue.length }} / {{ max }}
      </span>
    </div>

    <!-- Tag presque identique à un tag existant : utiliser l'existant (conseillé) ou garder le sien. -->
    <div v-if="similar" class="tag-input__similar">
      <span>« {{ similar.existing }} » existe déjà.</span>
      <span class="d-flex flex-wrap ga-2">
        <PmChip
          :text="`Utiliser « ${similar.existing} »`"
          size="sm"
          active
          @mousedown.prevent
          @click="resolveSimilar(true)"
        />
        <PmChip :text="`Garder « ${similar.typed} »`" size="sm" @mousedown.prevent @click="resolveSimilar(false)" />
      </span>
    </div>

    <ul v-else-if="matches.length" :id="listboxId" class="tag-input__matches" role="listbox" :aria-label="'Tags correspondants'">
      <li v-for="(item, index) in matches" :key="item.tag" role="option" :aria-selected="index === activeIndex">
        <button
          type="button"
          class="tag-input__match"
          :class="{ 'tag-input__match--active': index === activeIndex }"
          @mousedown.prevent
          @click="choose(item.tag)"
        >
          <v-icon :icon="mdiTagOutline" size="16" />
          <span class="tag-input__match-label">{{ item.tag }}</span>
          <span v-if="item.count" class="tag-input__match-count">{{ formatCount(item.count, 'photo') }}</span>
        </button>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import PmChip from '@/components/ui-kit/form/PmChip.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { MAX_PHOTO_TAG_LENGTH, MAX_PHOTO_TAGS } from '@/constants/tagLimits'
import { formatCount } from '@/helpers/count.helper'
import { findSimilarTag, isTagTooLong, matchTags, normalizeTag, splitTagInput } from '@/helpers/tags.helper'
import type { ITagCount } from '@/services/photoTagsService'
import { mdiClose, mdiPlus, mdiTagOutline } from '@mdi/js'
import { computed, onMounted, ref, useId, watch } from 'vue'

interface IProps {
  modelValue: string[]
  // Tags connus (les siens, ceux de la communauté) avec leur nombre de photos : autocomplétion et
  // détection des quasi-doublons.
  known?: ITagCount[]
  max?: number
  placeholder?: string
  autofocus?: boolean
  showCounter?: boolean
  // Tags déjà sur la photo avant la limite de longueur : gardés tels quels (cf. backend).
  allowLong?: string[]
}
const props = withDefaults(defineProps<IProps>(), {
  known: () => [],
  max: MAX_PHOTO_TAGS,
  placeholder: 'Ajouter un tag…',
  autofocus: false,
  showCounter: true,
  allowLong: () => []
})
// `pending` : un tag est en cours de saisie (pas encore validé) ou non.
const emit = defineEmits<{ 'update:modelValue': [tags: string[]]; pending: [hasText: boolean] }>()
// Relie le champ (combobox) à sa liste de suggestions pour les lecteurs d'écran.
const listboxId = useId()

const inputEl = ref<HTMLInputElement>()
const text = ref('')
const focused = ref(false)
const error = ref('')
const activeIndex = ref(-1)
const similar = ref<{ typed: string; existing: string } | null>(null)

const hint = computed(() =>
  props.modelValue.length >= props.max ? `${props.max} tags maximum` : 'Entrée ou virgule pour valider un tag'
)

const matches = computed(() => {
  if (!text.value.trim()) return []
  const current = new Set(props.modelValue)
  return matchTags(
    text.value,
    props.known.filter((k) => !current.has(k.tag))
  )
})

const focus = () => inputEl.value?.focus()

const setTags = (tags: string[]) => emit('update:modelValue', tags)

const remove = (tag: string) => {
  error.value = ''
  setTags(props.modelValue.filter((t) => t !== tag))
}

// Ajoute un tag (déjà nettoyé) ; renvoie false s'il est refusé (message affiché).
const addOne = (tag: string, skipSimilarCheck = false): boolean => {
  if (props.modelValue.includes(tag)) return true
  if (isTagTooLong(tag) && !props.allowLong.includes(tag)) {
    error.value = `${MAX_PHOTO_TAG_LENGTH} caractères maximum par tag`
    return false
  }
  if (props.modelValue.length >= props.max) {
    error.value = `${props.max} tags maximum par photo`
    return false
  }
  if (!skipSimilarCheck) {
    const inList = findSimilarTag(tag, props.modelValue)
    if (inList) {
      error.value = `« ${inList} » est déjà dans la liste`
      return false
    }
    const existing = findSimilarTag(
      tag,
      props.known.map((k) => k.tag)
    )
    if (existing) {
      similar.value = { typed: tag, existing }
      return false
    }
  }
  setTags([...props.modelValue, tag])
  return true
}

// Valide la saisie en cours (un ou plusieurs tags séparés par des virgules). Renvoie false si une
// partie reste à confirmer ou a été refusée (le texte restant est gardé dans le champ).
const commit = (): boolean => {
  error.value = ''
  similar.value = null
  const pieces = splitTagInput(text.value)
  const rest: string[] = []
  for (const piece of pieces) {
    if (rest.length || !addOne(piece)) rest.push(piece)
  }
  text.value = rest.join(', ')
  activeIndex.value = -1
  return rest.length === 0
}

const choose = (tag: string) => {
  error.value = ''
  similar.value = null
  if (addOne(normalizeTag(tag), true)) text.value = ''
  activeIndex.value = -1
  focus()
}

const resolveSimilar = (useExisting: boolean) => {
  const pending = similar.value
  similar.value = null
  if (!pending) return
  if (addOne(useExisting ? pending.existing : pending.typed, true)) {
    const rest = splitTagInput(text.value).slice(1)
    text.value = rest.join(', ')
  }
  focus()
}

// Virgule tapée (clavier mobile compris, qui n'envoie pas toujours de touche) : valide ce qui précède.
const onInput = () => {
  error.value = ''
  similar.value = null
  activeIndex.value = -1
  if (/[,;]/.test(text.value)) {
    const endsWithSeparator = /[,;]\s*$/.test(text.value)
    const pieces = text.value.split(/[,;]/)
    const typing = endsWithSeparator ? '' : (pieces.pop() ?? '')
    text.value = pieces.join(',')
    const ok = commit()
    if (ok) text.value = typing
  }
}

const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Enter') {
    e.preventDefault()
    const match = matches.value[activeIndex.value]
    if (match) choose(match.tag)
    else if (text.value.trim()) commit()
  } else if (e.key === 'Backspace' && !text.value && props.modelValue.length) {
    remove(props.modelValue[props.modelValue.length - 1]!)
  } else if (e.key === 'ArrowDown' && matches.value.length) {
    e.preventDefault()
    activeIndex.value = (activeIndex.value + 1) % matches.value.length
  } else if (e.key === 'ArrowUp' && matches.value.length) {
    e.preventDefault()
    activeIndex.value = activeIndex.value <= 0 ? matches.value.length - 1 : activeIndex.value - 1
  } else if (e.key === 'Escape' && text.value) {
    e.stopPropagation()
    text.value = ''
    similar.value = null
  }
}

// En quittant le champ, le tag tapé est validé (pas perdu), sauf s'il attend une confirmation.
const onBlur = () => {
  focused.value = false
  if (text.value.trim() && !similar.value) commit()
}

watch(
  () => !!text.value.trim(),
  (hasText) => emit('pending', hasText)
)

onMounted(() => {
  if (props.autofocus) focus()
})

defineExpose({ focus, commit, hasPendingText: () => !!text.value.trim() })
</script>

<style scoped>
/* Champ à pastilles : aucun composant Vuetify ne fait cette saisie sans menu flottant. */
.tag-input {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  padding: 6px 8px;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-25));
  border-radius: var(--pm-radius-md);
  background: rgb(var(--v-theme-surface));
  cursor: text;
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}

.tag-input--focused {
  border-color: rgb(var(--v-theme-primary));
  box-shadow: var(--pm-ring-focus);
}

.tag-input--error {
  border-color: rgb(var(--v-theme-error));
}

.tag-input__chip {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  max-width: 100%;
  height: 28px;
  padding: 0 4px 0 10px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
  font-size: var(--pm-text-sm);
  font-weight: 700;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.tag-input__chip-remove {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  color: inherit;
  background: transparent;
  cursor: pointer;
}

.tag-input__chip-remove:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-18));
}

.tag-input__field {
  flex: 1 1 120px;
  min-width: 0;
  height: 30px;
  padding: 0 4px;
  border: none;
  outline: none;
  background: transparent;
  color: rgb(var(--v-theme-on-surface));
  /* 16 px : pas de zoom automatique d'iOS au focus. */
  font-size: var(--pm-text-lg);
}

.tag-input__add {
  flex-shrink: 0;
}

.tag-input__meta {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-top: 4px;
  padding: 0 4px;
  font-size: var(--pm-text-2xs);
}

.tag-input__hint {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.tag-input__error {
  color: rgb(var(--v-theme-error));
  font-weight: 600;
}

.tag-input__counter {
  flex-shrink: 0;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  font-variant-numeric: tabular-nums;
}

.tag-input__counter--full {
  color: rgb(var(--v-theme-primaryText));
  font-weight: 700;
}

.tag-input__similar {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 8px;
  padding: 10px 12px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-pmHoney), var(--pm-alpha-18));
  font-size: var(--pm-text-sm);
}

.tag-input__matches {
  list-style: none;
  margin: 6px 0 0;
  padding: 4px;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
  border-radius: var(--pm-radius-md);
  background: rgb(var(--v-theme-surface));
}

.tag-input__match {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 40px;
  padding: 0 10px;
  border-radius: var(--pm-radius-sm);
  background: transparent;
  color: rgb(var(--v-theme-on-surface));
  font-size: var(--pm-text-md);
  text-align: left;
  cursor: pointer;
}

.tag-input__match:hover,
.tag-input__match--active {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.tag-input__match-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-weight: 600;
}

.tag-input__match-count {
  flex-shrink: 0;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}
</style>
