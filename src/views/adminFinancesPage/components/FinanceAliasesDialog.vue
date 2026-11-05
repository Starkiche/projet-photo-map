<template>
  <v-dialog
    :model-value="modelValue"
    max-width="640"
    scrollable
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card rounded="xl" class="pa-2">
      <v-card-title class="fin-h2 font-weight-bold">Noms des commerces</v-card-title>
      <v-card-subtitle class="fin-small text-wrap">
        Si le libellé d'une opération contient le mot-clé, le vrai nom s'affiche après, en italique — pour toutes les
        opérations, y compris celles des prochains relevés.
      </v-card-subtitle>

      <v-card-text class="d-flex flex-column ga-4">
        <!-- Formulaire : ajout, ou modification de la correspondance choisie dans la liste -->
        <div class="alias-form rounded-lg pa-3 d-flex flex-column ga-3">
          <div v-if="sourceLabel && editedId === null" class="fin-small text-medium-emphasis">
            Garde seulement le mot qui désigne le commerce (ex : DEYAN) : le libellé complet contient la date et ne
            concernerait que cette opération.
          </div>
          <div class="d-flex flex-wrap ga-3">
            <v-text-field
              v-model="pattern"
              label="Si le libellé contient"
              placeholder="Ex : DEYAN"
              variant="outlined"
              density="comfortable"
              hide-details
              class="alias-field"
              autofocus
            />
            <v-text-field
              v-model="alias"
              label="Afficher"
              placeholder="Ex : Resto turc Conflans"
              variant="outlined"
              density="comfortable"
              hide-details
              class="alias-field"
              @keyup.enter="submit"
            />
          </div>
          <div class="d-flex align-center flex-wrap ga-2">
            <span class="fin-small text-medium-emphasis">
              <template v-if="pattern.trim().length >= 2">
                {{ matchCount }} opération{{ matchCount > 1 ? 's' : '' }} concernée{{ matchCount > 1 ? 's' : '' }}
              </template>
              <template v-else>Au moins 2 caractères</template>
            </span>
            <v-spacer />
            <v-btn v-if="editedId !== null" variant="text" size="small" @click="resetForm">Annuler</v-btn>
            <v-btn color="primary" variant="flat" rounded="pill" size="small" :disabled="!isValid" @click="submit">
              {{ editedId !== null ? 'Enregistrer' : 'Ajouter' }}
            </v-btn>
          </div>
        </div>

        <!-- Correspondances enregistrées -->
        <div>
          <v-text-field
            v-if="aliases.length > 6"
            v-model="filter"
            :prepend-inner-icon="mdiMagnify"
            placeholder="Filtrer"
            variant="solo-filled"
            flat
            rounded="pill"
            density="compact"
            hide-details
            clearable
            class="mb-2"
          />
          <div v-if="!aliases.length" class="fin-text text-medium-emphasis text-center py-4">
            Aucune correspondance pour l'instant.
          </div>
          <v-list v-else density="compact" class="pa-0">
            <v-list-item
              v-for="item in filteredAliases"
              :key="item.id"
              :active="editedId === item.id"
              rounded="lg"
              @click="startEdit(item)"
            >
              <v-list-item-title class="d-flex align-center ga-2">
                <span class="alias-pattern">{{ item.pattern }}</span>
                <v-icon :icon="mdiArrowRight" size="14" class="text-medium-emphasis" />
                <span class="label-alias text-truncate">{{ item.alias }}</span>
              </v-list-item-title>
              <v-list-item-subtitle class="fin-small">
                {{ countFor(item.pattern) }} opération{{ countFor(item.pattern) > 1 ? 's' : '' }}
              </v-list-item-subtitle>
              <template #append>
                <v-btn
                  :icon="mdiDeleteOutline"
                  size="x-small"
                  variant="text"
                  title="Supprimer"
                  @click.stop="emit('delete', item.id)"
                />
              </template>
            </v-list-item>
          </v-list>
        </div>
      </v-card-text>

      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" @click="emit('update:modelValue', false)">Fermer</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { mdiArrowRight, mdiDeleteOutline, mdiMagnify } from '@mdi/js'
import { computed, ref, watch } from 'vue'
import { findAlias, labelMatches } from '../helpers/financeAliases'
import type { IFinanceAlias, IFinanceTransaction } from '../interfaces/IFinance'

const props = defineProps<{
  modelValue: boolean
  aliases: IFinanceAlias[]
  transactions: IFinanceTransaction[]
  // Libellé de l'opération d'où l'on crée la correspondance (motif suggéré), null depuis l'en-tête
  sourceLabel: string | null
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  create: [payload: { pattern: string; alias: string }]
  update: [id: number, payload: { pattern: string; alias: string }]
  delete: [id: number]
}>()

const pattern = ref('')
const alias = ref('')
const editedId = ref<number | null>(null)
const filter = ref('')

const countFor = (value: string) => props.transactions.filter((t) => labelMatches(t.label, value)).length
const matchCount = computed(() => countFor(pattern.value))
const isValid = computed(() => pattern.value.trim().length >= 2 && !!alias.value.trim())

const filteredAliases = computed(() => {
  const query = (filter.value ?? '').trim()
  return query
    ? props.aliases.filter((a) => labelMatches(a.pattern, query) || labelMatches(a.alias, query))
    : props.aliases
})

const resetForm = () => {
  editedId.value = null
  pattern.value = ''
  alias.value = ''
}

const startEdit = (item: IFinanceAlias) => {
  editedId.value = item.id
  pattern.value = item.pattern
  alias.value = item.alias
}

const submit = () => {
  if (!isValid.value) return
  const payload = { pattern: pattern.value.trim(), alias: alias.value.trim() }
  if (editedId.value !== null) emit('update', editedId.value, payload)
  else emit('create', payload)
  resetForm()
}

// À l'ouverture depuis une ligne : son libellé complet comme mot-clé (à raccourcir), ou la
// correspondance existante qui s'y applique
watch(
  () => props.modelValue,
  (open) => {
    if (!open) return
    resetForm()
    filter.value = ''
    if (!props.sourceLabel) return
    const existing = findAlias(props.sourceLabel, props.aliases)
    if (existing) startEdit(existing)
    else pattern.value = props.sourceLabel.trim().replace(/s+/g, ' ')
  }
)
</script>

<style scoped>
.alias-form {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
}

.alias-field {
  flex: 1 1 200px;
}

.alias-pattern {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: var(--pm-text-sm);
}
</style>
