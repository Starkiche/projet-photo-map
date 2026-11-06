<template>
  <!-- « Personnes » : les personnes reconnues sur ses photos (privé). « À identifier » : tous les
       visages pas encore confirmés, un nom à taper sous chacun (pré-rempli quand l'app a une idée),
       Entrée = enregistrer et passer au suivant ; ses personnes (renommer / fusionner, supprimer) ;
       la désactivation qui efface tout. -->
  <div class="my-people-page pa-3 pa-md-6">
    <header class="mb-4">
      <PmBtn variant="text" size="sm" :icon="mdiArrowLeft" text="Toutes mes photos" :to="myPhotosRoute()" />
      <h1 class="my-people-page__title">Personnes</h1>
      <p class="my-people-page__muted">
        <v-icon :icon="mdiLockOutline" size="14" />
        Visible par toi seul : personne d’autre ne voit les visages ni les noms.
      </p>
    </header>

    <div v-if="!scanStore.status" class="d-flex flex-column ga-2">
      <SkeletonBlock v-for="n in 4" :key="n" height="72px" radius="12px" />
    </div>

    <EmptyState
      v-else-if="!scanStore.enabled"
      :icon="mdiFaceRecognition"
      title="Retrouve tes proches sur tes photos"
      subtitle="L’app repère les visages de tes photos, directement dans ton navigateur, et te propose de leur donner un nom. Tu pourras ensuite chercher toutes les photos d’une personne. Ces informations sont privées."
      cta-text="Activer la reconnaissance"
      :cta-icon="mdiFaceRecognition"
      @cta-click="enable"
    />

    <template v-else>
      <!-- Avancement de l'analyse. -->
      <div class="my-people-page__panel mb-4">
        <div class="d-flex align-center ga-3">
          <div class="flex-grow-1">
            <div class="pm-text-sm font-weight-bold">
              {{ scanStore.status.scanned.toLocaleString('fr-FR') }} /
              {{ scanStore.status.total.toLocaleString('fr-FR') }}
              photos analysées
            </div>
            <div class="pm-text-xs text-medium-emphasis">
              <template v-if="scanStore.unsupported">Ce navigateur ne permet pas d’analyser les visages.</template>
              <template v-else-if="scanStore.running">Analyse en cours, tu peux continuer à naviguer.</template>
              <template v-else-if="scanStore.remaining">Plus rapide depuis un ordinateur.</template>
              <template v-else>Les nouvelles photos sont analysées à l’envoi.</template>
            </div>
            <v-progress-linear
              v-if="scanStore.status.total"
              :model-value="(100 * scanStore.status.scanned) / scanStore.status.total"
              color="primary"
              rounded
              height="4"
              class="mt-2"
            />
          </div>
          <PmBtn
            v-if="scanStore.running"
            text="Pause"
            size="sm"
            variant="outline"
            :icon="mdiPause"
            @click="scanStore.stop()"
          />
          <PmBtn
            v-else-if="scanStore.remaining && !scanStore.unsupported"
            text="Analyser"
            size="sm"
            variant="outline"
            :icon="mdiPlay"
            @click="scanStore.start()"
          />
        </div>
      </div>

      <!-- À identifier : inconnus et propositions dans une seule liste, dans un ordre qui ne bouge pas
           (un visage enregistré disparaît, les autres restent à leur place). -->
      <section v-if="todo.length" class="mb-6">
        <div class="d-flex align-center ga-2 mb-1">
          <h2 class="my-people-page__section">À identifier</h2>
          <span class="pm-text-xs text-medium-emphasis">{{ formatCount(todoTotal, 'visage') }}</span>
        </div>
        <p class="my-people-page__muted mb-3">
          Écris le nom sous chaque visage puis Entrée : on passe au suivant. Laisse vide pour passer.
        </p>
        <datalist id="people-names">
          <option v-for="person in people" :key="person.id" :value="person.name" />
        </datalist>
        <div class="my-people-page__todo">
          <div v-for="(item, index) in todo" :key="item.face.id" class="my-people-page__todo-item">
            <FaceAvatar
              :src="item.face.thumb"
              :size="faceSize"
              :dashed="item.face.status === 'suggested'"
              :unknown="item.face.status !== 'suggested'"
            />
            <input
              :ref="(el) => setInputRef(index, el)"
              v-model="item.name"
              class="my-people-page__name"
              :class="{ 'is-suggestion': item.face.status === 'suggested' && !item.touched }"
              list="people-names"
              placeholder="Qui est-ce ?"
              maxlength="60"
              autocomplete="off"
              :aria-label="
                item.face.status === 'suggested' ? `Proposé : ${item.face.personName}` : 'Nom de la personne'
              "
              :disabled="item.saving"
              @input="item.touched = true"
              @keydown.enter.prevent="save(index)"
            />
            <div class="d-flex ga-1">
              <PmIconBtn
                :icon="mdiCheck"
                label="Enregistrer ce nom"
                size="sm"
                variant="solid"
                :disabled="item.saving || !item.name.trim()"
                @click="save(index)"
              />
              <PmIconBtn
                :icon="mdiEyeOffOutline"
                label="Ignorer ce visage"
                size="sm"
                variant="plain"
                :disabled="item.saving"
                @click="ignore(index)"
              />
            </div>
          </div>
        </div>
        <div v-if="todo.length < todoTotal" class="d-flex justify-center mt-3">
          <PmBtn variant="outline" size="sm" text="Voir plus" :loading="loadingMore" @click="loadMoreTodo" />
        </div>
      </section>

      <!-- Ses personnes : un appui = ses photos ; renommer (fusion si le nom existe) ou supprimer. -->
      <section class="mb-6">
        <h2 class="my-people-page__section mb-2">Mes personnes</h2>
        <p v-if="!people.length" class="my-people-page__muted">
          Donne un nom à un visage (ci-dessus, ou sous une de tes photos) : l’app reconnaîtra ensuite cette personne sur
          tes autres photos.
        </p>
        <div v-else class="my-people-page__people">
          <div v-for="person in people" :key="person.id" class="my-people-page__person">
            <RouterLink :to="myPhotosRoute(person.id)" class="my-people-page__person-link">
              <FaceAvatar :src="person.thumb" :size="72" />
              <span class="my-people-page__person-name">{{ person.name }}</span>
              <span class="pm-text-xs text-medium-emphasis">{{ formatCount(person.photoCount, 'photo') }}</span>
            </RouterLink>
            <v-menu location="bottom end">
              <template #activator="{ props: menuProps }">
                <PmIconBtn
                  v-bind="menuProps"
                  :icon="mdiDotsVertical"
                  :label="`Gérer ${person.name}`"
                  size="sm"
                  variant="plain"
                  class="my-people-page__person-menu"
                />
              </template>
              <v-list density="compact">
                <v-list-item :prepend-icon="mdiPencilOutline" title="Renommer" @click="openRename(person)" />
                <v-list-item
                  :prepend-icon="mdiImageMultipleOutline"
                  title="Revoir ses visages"
                  @click="openPersonFaces(person)"
                />
                <v-list-item
                  :prepend-icon="mdiTrashCanOutline"
                  title="Supprimer"
                  class="text-error"
                  @click="askDelete(person)"
                />
              </v-list>
            </v-menu>
          </div>
        </div>
      </section>

      <!-- Visages d'une personne (reconnus automatiquement compris) : retirer ceux qui ne sont pas elle. -->
      <section v-if="reviewPerson" class="mb-6">
        <div class="d-flex align-center ga-2 mb-2">
          <h2 class="my-people-page__section">Visages de {{ reviewPerson.name }}</h2>
          <span class="flex-grow-1" />
          <PmIconBtn :icon="mdiClose" label="Fermer" size="sm" variant="plain" @click="reviewPerson = null" />
        </div>
        <p class="my-people-page__muted mb-2">
          Touche un visage qui n’est pas {{ reviewPerson.name }} pour le retirer.
        </p>
        <div class="my-people-page__grid">
          <button
            v-for="face in personFaces"
            :key="face.id"
            type="button"
            class="my-people-page__face my-people-page__pick"
            :aria-label="`Ce n'est pas ${reviewPerson.name}`"
            :disabled="busy"
            @click="act([face], { action: 'reject' })"
          >
            <FaceAvatar :src="face.thumb" :size="faceSize" :dashed="face.status !== 'confirmed'" />
            <span class="pm-text-2xs text-medium-emphasis">{{
              face.status === 'confirmed' ? 'Confirmé' : 'Reconnu'
            }}</span>
          </button>
        </div>
      </section>

      <div class="d-flex justify-center mt-8 mb-4">
        <PmBtn
          variant="text"
          tone="danger"
          :icon="mdiFaceRecognition"
          text="Désactiver et effacer les données"
          @click="confirmDisable = true"
        />
      </div>
    </template>

    <v-dialog v-model="renameOpen" max-width="420">
      <v-card class="pa-4 rounded-xl">
        <div class="pm-text-lg font-weight-bold mb-3">Renommer</div>
        <v-text-field
          v-model="renameValue"
          label="Nom"
          variant="outlined"
          hide-details
          autofocus
          :maxlength="60"
          @keydown.enter="saveRename"
        />
        <p class="my-people-page__muted mt-2">
          Si ce nom est déjà celui d’une autre personne, les deux sont fusionnées.
        </p>
        <div class="d-flex justify-end ga-2 mt-4">
          <PmBtn variant="text" text="Annuler" @click="renameOpen = false" />
          <PmBtn text="Enregistrer" :loading="busy" :disabled="!renameValue.trim()" @click="saveRename" />
        </div>
      </v-card>
    </v-dialog>

    <v-dialog v-model="deleteOpen" max-width="420">
      <v-card class="pa-4 rounded-xl">
        <div class="pm-text-lg font-weight-bold mb-2">Supprimer {{ toDelete?.name }} ?</div>
        <p class="my-people-page__muted">
          Ses visages redeviendront « Qui est-ce ? ». Tes photos ne sont pas touchées.
        </p>
        <div class="d-flex justify-end ga-2 mt-4">
          <PmBtn variant="text" text="Annuler" @click="deleteOpen = false" />
          <PmBtn tone="danger" text="Supprimer" :loading="busy" @click="doDelete" />
        </div>
      </v-card>
    </v-dialog>

    <v-dialog v-model="confirmDisable" max-width="440">
      <v-card class="pa-4 rounded-xl">
        <div class="pm-text-lg font-weight-bold mb-2">Désactiver la reconnaissance ?</div>
        <p class="my-people-page__muted">
          Tous les visages trouvés et toutes tes personnes seront effacés. Tes photos ne sont pas touchées. Tu pourras
          réactiver la fonction plus tard (tes photos seront alors réanalysées).
        </p>
        <div class="d-flex justify-end ga-2 mt-4">
          <PmBtn variant="text" text="Annuler" @click="confirmDisable = false" />
          <PmBtn tone="danger" text="Désactiver et effacer" :loading="busy" @click="disable" />
        </div>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import EmptyState from '@/components/app/EmptyState.vue'
import SkeletonBlock from '@/components/app/SkeletonBlock.vue'
import FaceAvatar from '@/components/app/faces/FaceAvatar.vue'
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { usePeopleList } from '@/composables/faces/usePeopleList'
import useToast from '@/composables/utils/useToast'
import { formatCount } from '@/helpers/count.helper'
import type { IFace, IFacePerson } from '@/interfaces/IFace'
import RouteName from '@/router/RouteName'
import { deletePerson, renamePerson, reviewFaces, updateFaces, type IFaceUpdate } from '@/services/facesService'
import { useAuthStore } from '@/stores/authStore'
import { useFaceScanStore } from '@/stores/faceScanStore'
import { useLoaderStore } from '@/stores/loaderStore'
import {
  mdiArrowLeft,
  mdiCheck,
  mdiClose,
  mdiDotsVertical,
  mdiEyeOffOutline,
  mdiFaceRecognition,
  mdiImageMultipleOutline,
  mdiLockOutline,
  mdiPause,
  mdiPencilOutline,
  mdiPlay,
  mdiTrashCanOutline
} from '@mdi/js'
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useDisplay } from 'vuetify'

const PAGE = 60

const authStore = useAuthStore()
const scanStore = useFaceScanStore()
const loaderStore = useLoaderStore()
const toast = useToast()
const { mobile } = useDisplay()
const { people, reload: reloadPeople } = usePeopleList()

// Un visage à identifier et le nom en cours de saisie (pré-rempli par la proposition de l'app).
interface ITodoFace {
  face: IFace
  name: string
  // Modifié à la main : une nouvelle proposition ne l'écrase plus.
  touched: boolean
  saving: boolean
}

const todo = ref<ITodoFace[]>([])
const todoTotal = ref(0)
const loadingMore = ref(false)
const busy = ref(false)
const reviewPerson = ref<IFacePerson | null>(null)
const personFaces = ref<IFace[]>([])

const renameOpen = ref(false)
const renameValue = ref('')
const toRename = ref<IFacePerson | null>(null)
const deleteOpen = ref(false)
const toDelete = ref<IFacePerson | null>(null)
const confirmDisable = ref(false)

const faceSize = computed(() => (mobile.value ? 64 : 76))

const myPhotosRoute = (person?: number) => ({
  name: RouteName.MY_PHOTOS,
  params: { username: authStore.currentUsername },
  ...(person && { query: { person: String(person) } })
})

const toTodo = (face: IFace): ITodoFace => ({
  face,
  name: face.status === 'suggested' ? (face.personName ?? '') : '',
  touched: false,
  saving: false
})

// Relit la liste sans la réordonner : les visages déjà affichés gardent leur place (proposition mise
// à jour si le nom n'a pas été touché), ceux qui ne sont plus à identifier disparaissent, les
// nouveaux s'ajoutent à la fin.
const mergeTodo = (faces: IFace[]) => {
  const fresh = new Map(faces.map((f) => [f.id, f]))
  const kept: ITodoFace[] = []
  for (const item of todo.value) {
    const face = fresh.get(item.face.id)
    if (!face) continue
    fresh.delete(face.id)
    const suggestion = face.status === 'suggested' ? (face.personName ?? '') : ''
    kept.push({ ...item, face, name: item.touched ? item.name : suggestion })
  }
  todo.value = [...kept, ...[...fresh.values()].map(toTodo)]
}

const loadAll = async () => {
  if (!scanStore.enabled) return
  try {
    const result = await reviewFaces({ status: 'todo' }, Math.min(120, Math.max(PAGE, todo.value.length)))
    mergeTodo(result.faces)
    todoTotal.value = result.total
    if (reviewPerson.value) personFaces.value = (await reviewFaces({ personId: reviewPerson.value.id }, 120)).faces
  } catch {
    // Liste gardée telle quelle.
  }
  void reloadPeople()
}

const loadMoreTodo = async () => {
  loadingMore.value = true
  try {
    const more = await reviewFaces({ status: 'todo' }, PAGE, todo.value.length)
    const known = new Set(todo.value.map((t) => t.face.id))
    todo.value = [...todo.value, ...more.faces.filter((f) => !known.has(f.id)).map(toTodo)]
    todoTotal.value = more.total
  } finally {
    loadingMore.value = false
  }
}

// Champs de nom, pour passer de l'un à l'autre au clavier.
const inputRefs: (HTMLInputElement | null)[] = []
const setInputRef = (index: number, el: unknown) => {
  inputRefs[index] = el instanceof HTMLInputElement ? el : null
}
const focusAt = (index: number) =>
  void nextTick(() => {
    const el = inputRefs[Math.min(index, todo.value.length - 1)]
    el?.focus()
    el?.select()
  })

// Recherche de personne sans tenir compte des majuscules ni des accents.
const fold = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()

// Relecture en arrière-plan après une identification (autres visages reconnus ou proposés).
let refreshSoonTimer: ReturnType<typeof setTimeout> | null = null
const refreshSoon = () => {
  if (refreshSoonTimer) clearTimeout(refreshSoonTimer)
  refreshSoonTimer = setTimeout(() => {
    refreshSoonTimer = null
    void loadAll()
  }, 1200)
}

const removeTodo = (item: ITodoFace) => {
  todo.value = todo.value.filter((t) => t !== item)
  todoTotal.value = Math.max(0, todoTotal.value - 1)
}

// Entrée / ✓ : enregistre le nom (personne existante du même nom, sinon nouvelle) et passe au
// visage suivant ; champ vide : passe simplement au suivant.
const save = async (index: number) => {
  const item = todo.value[index]
  if (!item || item.saving) return
  const name = item.name.trim().replace(/\s+/g, ' ')
  if (!name) {
    focusAt(index + 1)
    return
  }
  const existing = people.value.find((p) => fold(p.name) === fold(name))
  item.saving = true
  try {
    const result = await updateFaces(
      [item.face.id],
      existing ? { action: 'assign', personId: existing.id } : { action: 'assign', name }
    )
    removeTodo(item)
    focusAt(index)
    if (result.recognized > 0) {
      const n = result.recognized
      toast.displaySuccess({
        message: `${n.toLocaleString('fr-FR')} autre${n > 1 ? 's' : ''} visage${n > 1 ? 's' : ''} de ${existing?.name ?? name} reconnu${n > 1 ? 's' : ''} ou proposé${n > 1 ? 's' : ''}.`,
        hideCloseButton: true
      })
    }
    void scanStore.refreshStatus()
    refreshSoon()
  } catch (error) {
    item.saving = false
    toast.displayError({ message: error instanceof Error ? error.message : 'Impossible d’enregistrer, réessaie.' })
  }
}

const ignore = async (index: number) => {
  const item = todo.value[index]
  if (!item || item.saving) return
  item.saving = true
  try {
    await updateFaces([item.face.id], { action: 'ignore' })
    removeTodo(item)
    focusAt(index)
    void scanStore.refreshStatus()
  } catch (error) {
    item.saving = false
    toast.displayError({ message: error instanceof Error ? error.message : 'Impossible d’enregistrer, réessaie.' })
  }
}

// Revoir les visages d'une personne : un appui retire celui qui n'est pas elle.
const act = async (faces: IFace[], update: IFaceUpdate) => {
  if (!faces.length || busy.value) return
  busy.value = true
  try {
    await updateFaces(
      faces.map((f) => f.id),
      update
    )
    void scanStore.refreshStatus()
    await loadAll()
  } catch (error) {
    toast.displayError({ message: error instanceof Error ? error.message : 'Impossible d’enregistrer, réessaie.' })
  } finally {
    busy.value = false
  }
}

const openPersonFaces = async (person: IFacePerson) => {
  reviewPerson.value = person
  personFaces.value = (await reviewFaces({ personId: person.id }, 120)).faces
}

const openRename = (person: IFacePerson) => {
  toRename.value = person
  renameValue.value = person.name
  renameOpen.value = true
}

const saveRename = async () => {
  const person = toRename.value
  const name = renameValue.value.trim()
  if (!person || !name || busy.value) return
  busy.value = true
  try {
    const result = await renamePerson(person.id, name)
    toast.displaySuccess({
      message: result.merged ? `Fusionné avec « ${result.name} ».` : 'Renommé.',
      hideCloseButton: true
    })
    renameOpen.value = false
    await loadAll()
  } catch (error) {
    toast.displayError({ message: error instanceof Error ? error.message : 'Impossible de renommer, réessaie.' })
  } finally {
    busy.value = false
  }
}

const askDelete = (person: IFacePerson) => {
  toDelete.value = person
  deleteOpen.value = true
}

const doDelete = async () => {
  const person = toDelete.value
  if (!person || busy.value) return
  busy.value = true
  try {
    await deletePerson(person.id)
    if (reviewPerson.value?.id === person.id) reviewPerson.value = null
    deleteOpen.value = false
    await loadAll()
  } catch (error) {
    toast.displayError({ message: error instanceof Error ? error.message : 'Impossible de supprimer, réessaie.' })
  } finally {
    busy.value = false
  }
}

const enable = async () => {
  try {
    await scanStore.setEnabled(true)
    scanStore.start({ maxPhotos: mobile.value ? 30 : undefined })
    await loadAll()
  } catch (error) {
    toast.displayError({ message: error instanceof Error ? error.message : 'Activation impossible, réessaie.' })
  }
}

const disable = async () => {
  busy.value = true
  try {
    await scanStore.setEnabled(false)
    confirmDisable.value = false
    todo.value = []
    todoTotal.value = 0
    reviewPerson.value = null
    void reloadPeople()
    toast.displaySuccess({ message: 'Reconnaissance désactivée, données effacées.', hideCloseButton: true })
  } catch (error) {
    toast.displayError({ message: error instanceof Error ? error.message : 'Impossible de désactiver, réessaie.' })
  } finally {
    busy.value = false
  }
}

// Analyse en cours : de nouveaux visages arrivent (relus au plus toutes les 3 s).
let refreshTimer: ReturnType<typeof setTimeout> | null = null
const onFacesUpdated = () => {
  if (refreshTimer) return
  refreshTimer = setTimeout(() => {
    refreshTimer = null
    if (!busy.value) void loadAll()
  }, 3000)
}

onMounted(async () => {
  bus.on(EventBusName.FACES_UPDATED, onFacesUpdated)
  await scanStore.refreshStatus()
  loaderStore.hide()
  await loadAll()
})

onBeforeUnmount(() => {
  bus.off(EventBusName.FACES_UPDATED, onFacesUpdated)
  if (refreshTimer) clearTimeout(refreshTimer)
  if (refreshSoonTimer) clearTimeout(refreshSoonTimer)
})
</script>

<style scoped>
.my-people-page {
  max-width: 980px;
  margin: 0 auto;
  padding-bottom: 96px !important;
}

.my-people-page__title {
  margin: 8px 0 2px;
  font-size: var(--pm-text-3xl);
  font-weight: 800;
  line-height: 1.1;
}

.my-people-page__muted {
  display: flex;
  align-items: center;
  gap: 4px;
  margin: 0;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.my-people-page__section {
  margin: 0;
  font-size: var(--pm-text-lg);
  font-weight: 800;
}

.my-people-page__panel {
  padding: 12px 14px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.my-people-page__grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.my-people-page__face {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

/* Visage à toucher (retrait d'un visage d'une personne) : bouton à sa mise en page. */
.my-people-page__pick {
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  cursor: pointer;
}

/* Liste « À identifier » : une case par visage, nom à taper dessous. */
.my-people-page__todo {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(128px, 1fr));
  gap: 16px 12px;
}

.my-people-page__todo-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.my-people-page__name {
  width: 100%;
  height: 32px;
  padding: 0 10px;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-25));
  border-radius: var(--pm-radius-sm);
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  font: inherit;
  font-size: var(--pm-text-sm);
  text-align: center;
}

.my-people-page__name:focus {
  outline: none;
  border-color: rgb(var(--v-theme-primary));
  box-shadow: var(--pm-ring-focus);
}

/* Nom proposé par l'app, pas encore validé. */
.my-people-page__name.is-suggestion {
  border-style: dashed;
  font-style: italic;
}

.my-people-page__people {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 12px;
}

.my-people-page__person {
  position: relative;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
}

.my-people-page__person-link {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 14px 8px 12px;
  color: inherit;
  text-decoration: none;
}

.my-people-page__person-name {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--pm-text-md);
  font-weight: 700;
}

.my-people-page__person-menu {
  position: absolute;
  top: 4px;
  right: 4px;
}
</style>
