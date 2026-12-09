<template>
  <!-- Une valeur de la charte (taille, couleur, bouton…) : aperçu, nom, précisions, barre
       d'occurrences et, au clic, la liste des fichiers où elle est utilisée. -->
  <div class="usage-row" :class="{ 'usage-row--open': open, 'usage-row--muted': muted }">
    <button type="button" class="usage-row__head" :aria-expanded="open" @click="open = !open">
      <span v-if="$slots.preview" class="usage-row__preview"><slot name="preview" /></span>
      <span class="usage-row__main">
        <span class="usage-row__value">
          {{ label ?? usage.value }}
          <span v-if="tag" class="usage-row__tag" :class="`usage-row__tag--${tagTone}`">{{ tag }}</span>
        </span>
        <span v-if="detailText" class="usage-row__details">{{ detailText }}</span>
      </span>
      <span class="usage-row__count">
        <span class="usage-row__bar"><span :style="{ width: `${barWidth}%` }" /></span>
        <strong>{{ usage.count }}</strong>
        <span class="usage-row__files">{{ usage.files.length }} fichier{{ usage.files.length > 1 ? 's' : '' }}</span>
      </span>
      <v-icon :icon="mdiChevronDown" size="18" class="usage-row__chevron" />
    </button>

    <ul v-if="open" class="usage-row__list">
      <li v-for="file in usage.files" :key="file.file">
        <code>src/{{ file.file }}</code>
        <span>× {{ file.count }}</span>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { mdiChevronDown } from '@mdi/js'
import { computed, ref } from 'vue'
import type { IDesignUsage } from './designInventory.types'

const props = withDefaults(
  defineProps<{
    usage: IDesignUsage
    // Plus grand nombre d'occurrences de la liste (longueur de la barre).
    max: number
    label?: string
    // Pastille à côté du nom (ex. « → 13 px », « = primary »).
    tag?: string
    tagTone?: 'ok' | 'warn' | 'info'
    // Précisions à afficher à la place de usage.details.
    details?: string
    // Valeur grisée (ex. couleur du thème inutilisée).
    muted?: boolean
  }>(),
  { tagTone: 'info' }
)

const open = ref(false)

const barWidth = computed(() => (props.max ? Math.max(3, Math.round((props.usage.count / props.max) * 100)) : 0))

// « 0.875rem × 34 · 14px × 1 », limité aux 6 premières précisions.
const detailText = computed(() => {
  if (props.details !== undefined) return props.details
  const entries = Object.entries(props.usage.details ?? {})
  if (!entries.length || (entries.length === 1 && entries[0]![0] === props.usage.value)) return ''
  const shown = entries.slice(0, 6).map(([detail, count]) => `${detail} × ${count}`)
  return entries.length > 6 ? `${shown.join(' · ')} · +${entries.length - 6}` : shown.join(' · ')
})
</script>

<style scoped>
.usage-row {
  border-bottom: 1px solid rgba(var(--v-theme-on-surface), 0.07);
}

.usage-row:last-child {
  border-bottom: none;
}

.usage-row--muted {
  opacity: 0.5;
}

.usage-row__head {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 10px 6px;
  border: none;
  border-radius: 12px;
  background: none;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.usage-row__head:hover {
  background: rgba(var(--v-theme-primary), 0.05);
}

.usage-row__preview {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 160px;
  min-height: 36px;
  overflow: hidden;
}

.usage-row__main {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.usage-row__value {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: var(--pm-text-md);
  font-weight: 700;
  word-break: break-word;
}

.usage-row__tag {
  padding: 1px 8px;
  border-radius: 999px;
  font-size: var(--pm-text-2xs);
  font-weight: 700;
  white-space: nowrap;
}

.usage-row__tag--ok {
  background: rgba(var(--v-theme-success), 0.12);
  color: rgb(var(--v-theme-success));
}

.usage-row__tag--warn {
  background: rgba(var(--v-theme-warning), 0.14);
  color: rgb(var(--v-theme-warning));
}

.usage-row__tag--info {
  background: rgba(var(--v-theme-primary), 0.1);
  color: rgb(var(--v-theme-primaryText));
}

.usage-row__details {
  overflow: hidden;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), 0.6);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.usage-row__count {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 8px;
  font-size: var(--pm-text-sm);
}

.usage-row__bar {
  width: 90px;
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(var(--v-theme-on-surface), 0.07);
}

.usage-row__bar span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: rgb(var(--v-theme-primary));
}

.usage-row__count strong {
  min-width: 30px;
  text-align: right;
}

.usage-row__files {
  min-width: 70px;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), 0.55);
}

.usage-row__chevron {
  flex-shrink: 0;
  opacity: 0.5;
  transition: transform 0.2s ease;
}

.usage-row--open .usage-row__chevron {
  transform: rotate(180deg);
}

.usage-row__list {
  display: grid;
  gap: 2px;
  margin: 0 0 10px;
  padding: 8px 12px;
  border-radius: 12px;
  background: rgba(var(--v-theme-on-surface), 0.035);
  list-style: none;
}

.usage-row__list li {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: var(--pm-text-xs);
}

.usage-row__list code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  word-break: break-all;
}

.usage-row__list span {
  flex-shrink: 0;
  color: rgba(var(--v-theme-on-surface), 0.55);
}

@media (max-width: 700px) {
  .usage-row__head {
    flex-wrap: wrap;
  }

  .usage-row__preview {
    width: 100%;
    justify-content: flex-start;
  }

  /* Nom et précisions sur toute la largeur ; compteur et chevron en dessous. */
  .usage-row__main {
    flex-basis: 100%;
  }

  .usage-row__details {
    white-space: normal;
  }

  .usage-row__count {
    flex: 1;
  }

  .usage-row__bar {
    width: 60px;
  }
}
</style>
