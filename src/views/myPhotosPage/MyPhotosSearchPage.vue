<template>
  <!-- Recherche de « Toutes mes photos » (bouton loupe, MyPhotosSearchFab.vue) : un grand champ dans un
       bandeau aux couleurs de l'en-tête de la photothèque, puis ses personnes (avatars ronds) et ses
       tags (nuage de pastilles, plus gros pour les plus utilisés), filtrés au fil de la frappe. Un appui
       renvoie sur ses photos filtrées (une option à la fois). Reconnaissance des personnes pas
       encore activée : la carte qui la présente. -->
  <div class="photos-search pa-2 pa-md-4">
    <section class="photos-search__hero">
      <div class="photos-search__glow photos-search__glow--a" />
      <div class="photos-search__glow photos-search__glow--b" />
      <div class="d-flex align-center ga-2 mb-3">
        <PmIconBtn :icon="mdiArrowLeft" label="Retour à mes photos" variant="frost" @click="backToPhotos" />
        <div class="photos-search__eyebrow">
          <v-icon :icon="mdiMagnify" size="14" />
          Recherche
        </div>
      </div>
      <h1 class="photos-search__title">Qui, quoi ?</h1>
      <label class="photos-search__field">
        <v-icon :icon="mdiMagnify" size="22" class="photos-search__field-icon" />
        <input
          ref="inputRef"
          v-model="query"
          type="search"
          placeholder="Une personne, un tag…"
          autocomplete="off"
          enterkeyhint="search"
          aria-label="Rechercher une personne ou un tag"
          @keydown.enter.prevent="pickFirst"
        />
        <PmIconBtn
          v-if="query"
          :icon="mdiClose"
          label="Effacer la recherche"
          size="sm"
          variant="plain"
          @click="clearQuery"
        />
      </label>
    </section>

    <!-- Personnes -->
    <section v-if="scanStore.status" class="photos-search__section">
      <div class="photos-search__section-head">
        <h2 class="photos-search__section-title">
          <v-icon :icon="mdiAccountMultipleOutline" size="20" />
          Personnes
        </h2>
        <span class="photos-search__private"><v-icon :icon="mdiLockOutline" size="12" />visible par toi seul</span>
        <span class="flex-grow-1" />
        <PmBtn
          v-if="scanStore.enabled"
          variant="text"
          size="sm"
          text="Gérer"
          :append-icon="mdiChevronRight"
          :to="peopleRoute"
        />
      </div>

      <!-- Pas encore activée : présentation et activation. -->
      <div v-if="!scanStore.enabled" class="photos-search__intro">
        <span class="photos-search__intro-icon"><v-icon :icon="mdiFaceRecognition" size="28" /></span>
        <div class="flex-grow-1">
          <div class="pm-text-lg font-weight-bold">Retrouve tes proches sur tes photos</div>
          <p class="pm-text-sm text-medium-emphasis mt-1">
            L’app repère les visages de tes photos, directement dans ton navigateur, et te propose de leur donner un
            nom. Tu pourras ensuite taper « Guillaume » ici pour voir toutes ses photos. Personne d’autre que toi ne
            voit ces informations.
          </p>
          <PmBtn
            class="mt-3"
            text="Activer la reconnaissance"
            :icon="mdiFaceRecognition"
            :loading="isEnabling"
            @click="enable"
          />
        </div>
      </div>

      <template v-else>
        <!-- Visages à identifier / analyse en cours. -->
        <div v-if="scanStore.status.toReview || scanStore.running || scanStore.remaining" class="photos-search__tasks">
          <RouterLink v-if="scanStore.status.toReview" :to="peopleRoute" class="photos-search__task">
            <span class="photos-search__task-icon"><v-icon :icon="mdiAccountQuestionOutline" size="20" /></span>
            <span class="flex-grow-1">
              <strong>{{ formatCount(scanStore.status.toReview, 'visage') }} à identifier</strong>
              <span class="d-block pm-text-xs text-medium-emphasis">Donne-leur un nom pour les retrouver ici.</span>
            </span>
            <v-icon :icon="mdiChevronRight" size="20" />
          </RouterLink>
          <div v-if="!scanStore.unsupported && (scanStore.running || scanStore.remaining)" class="photos-search__task">
            <span class="photos-search__task-icon"><v-icon :icon="mdiFaceRecognition" size="20" /></span>
            <span class="flex-grow-1">
              <strong>
                {{
                  scanStore.running ? 'Analyse des visages…' : `${formatCount(scanStore.remaining, 'photo')} à analyser`
                }}
              </strong>
              <v-progress-linear
                v-if="scanStore.status.total"
                :model-value="(100 * scanStore.status.scanned) / scanStore.status.total"
                color="primary"
                rounded
                height="4"
                class="mt-1"
              />
            </span>
            <PmBtn
              v-if="scanStore.running"
              text="Pause"
              size="sm"
              variant="outline"
              :icon="mdiPause"
              @click="scanStore.stop()"
            />
            <PmBtn v-else text="Analyser" size="sm" variant="outline" :icon="mdiPlay" @click="scanStore.start()" />
          </div>
        </div>

        <div v-if="shownPeople.length" class="photos-search__people">
          <button
            v-for="person in shownPeople"
            :key="person.id"
            type="button"
            class="photos-search__person"
            @click="pickPerson(person.id)"
          >
            <FaceAvatar :src="person.thumb" :size="mobile ? 60 : 72" />
            <span class="photos-search__person-name"><HighlightText :text="person.name" :query="query" /></span>
            <span class="photos-search__person-count">{{ formatCount(person.photoCount, 'photo') }}</span>
          </button>
        </div>
        <p v-else-if="!people.length" class="photos-search__muted">
          Ouvre une photo et touche un visage pour lui donner un nom : la personne apparaîtra ici.
        </p>
        <p v-else class="photos-search__muted">Aucune personne ne correspond à « {{ query }} ».</p>
      </template>
    </section>

    <!-- Tags -->
    <section class="photos-search__section">
      <div class="photos-search__section-head">
        <h2 class="photos-search__section-title">
          <v-icon :icon="mdiTagMultipleOutline" size="20" />
          Tags
        </h2>
        <span class="flex-grow-1" />
        <PmBtn variant="text" size="sm" text="Gérer" :append-icon="mdiChevronRight" :to="tagsRoute" />
      </div>
      <div v-if="tagsLoaded && (shownTags.length || showUntagged)" class="photos-search__tags">
        <button
          v-if="showUntagged"
          type="button"
          class="photos-search__tag photos-search__tag--untagged"
          @click="pickUntagged"
        >
          <v-icon :icon="mdiTagOffOutline" size="16" />
          Sans tag
          <span class="photos-search__tag-count">{{ tags.untagged.toLocaleString('fr-FR') }}</span>
        </button>
        <button
          v-for="item in shownTags"
          :key="item.tag"
          type="button"
          class="photos-search__tag"
          :class="`photos-search__tag--${tagSize(item.count)}`"
          @click="pickTag(item.tag)"
        >
          <span class="photos-search__tag-hash">#</span><HighlightText :text="item.tag" :query="query" />
          <span class="photos-search__tag-count">{{ item.count.toLocaleString('fr-FR') }}</span>
        </button>
      </div>
      <div v-else-if="!tagsLoaded" class="d-flex flex-wrap ga-2">
        <SkeletonBlock v-for="n in 8" :key="n" :width="`${60 + (n % 3) * 24}px`" height="34px" radius="999px" />
      </div>
      <p v-else-if="!tags.tags.length" class="photos-search__muted">
        Aucun tag pour l’instant : ajoute-en depuis les détails d’une photo (mer, montagne, ville…).
      </p>
      <p v-else class="photos-search__muted">Aucun tag ne correspond à « {{ query }} ».</p>
    </section>
  </div>
</template>

<script setup lang="ts">
import SkeletonBlock from '@/components/app/SkeletonBlock.vue'
import FaceAvatar from '@/components/app/faces/FaceAvatar.vue'
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { usePeopleList } from '@/composables/faces/usePeopleList'
import useToast from '@/composables/utils/useToast'
import { formatCount } from '@/helpers/count.helper'
import RouteName from '@/router/RouteName'
import type { IMyPhotosFilter } from '@/services/photosService'
import { listMyTags, type IMyTags } from '@/services/photoTagsService'
import { useAuthStore } from '@/stores/authStore'
import { useFaceScanStore } from '@/stores/faceScanStore'
import { useLoaderStore } from '@/stores/loaderStore'
import HighlightText from '@/views/myPhotosPage/components/HighlightText.vue'
import {
  mdiAccountMultipleOutline,
  mdiAccountQuestionOutline,
  mdiArrowLeft,
  mdiChevronRight,
  mdiClose,
  mdiFaceRecognition,
  mdiLockOutline,
  mdiMagnify,
  mdiPause,
  mdiPlay,
  mdiTagMultipleOutline,
  mdiTagOffOutline
} from '@mdi/js'
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useDisplay } from 'vuetify'

const router = useRouter()
const authStore = useAuthStore()
const scanStore = useFaceScanStore()
const loaderStore = useLoaderStore()
const toast = useToast()
const { mobile } = useDisplay()
const { people, load: loadPeople } = usePeopleList()

const inputRef = ref<HTMLInputElement>()
const query = ref('')
const tags = ref<IMyTags>({ tags: [], untagged: 0 })
const tagsLoaded = ref(false)
const isEnabling = ref(false)

const photosRoute = (filter: IMyPhotosFilter) => ({
  name: RouteName.MY_PHOTOS,
  params: { username: authStore.currentUsername },
  query: {
    ...(filter.tag ? { tag: filter.tag } : filter.untagged ? { untagged: '1' } : {}),
    ...(filter.person ? { person: String(filter.person) } : {})
  }
})
// ← : « Mes photos » non filtré. Si c'est la page d'avant dans l'historique, on y revient (pas de
// doublon) ; sinon la recherche est remplacée par elle.
const backToPhotos = () => {
  const target = router.resolve(photosRoute({})).fullPath
  if (window.history.state?.back === target) router.back()
  else void router.replace(target)
}
const peopleRoute = computed(() => ({ name: RouteName.MY_PEOPLE, params: { username: authStore.currentUsername } }))
const tagsRoute = computed(() => ({ name: RouteName.MY_TAGS, params: { username: authStore.currentUsername } }))

// Recherche sans tenir compte des majuscules ni des accents.
const fold = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()
const q = computed(() => fold(query.value))

const shownPeople = computed(() =>
  q.value ? people.value.filter((p) => fold(p.name).includes(q.value)) : people.value
)
const shownTags = computed(() =>
  q.value ? tags.value.tags.filter((t) => fold(t.tag).includes(q.value)) : tags.value.tags
)
const showUntagged = computed(() => !!tags.value.untagged && (!q.value || 'sans tag'.includes(q.value)))

// Nuage de tags : 3 tailles selon l'usage (rang parmi ses tags).
const tagSize = (count: number) => {
  const counts = tags.value.tags.map((t) => t.count)
  const max = Math.max(...counts, 1)
  return count >= max * 0.6 ? 'lg' : count >= max * 0.25 ? 'md' : 'sm'
}

// Un choix ouvre ses photos filtrées par-dessus la recherche dans l'historique (« Mes photos →
// recherche → résultats ») : le bouton précédent du téléphone, depuis les résultats, revient sur la
// recherche. Une seule option à la fois (personne ou tag) : les filtres en cours ne sont affichés
// nulle part, une combinaison serait invisible.
const go = (filter: IMyPhotosFilter) => void router.push(photosRoute(filter))
const pickPerson = (id: number) => go({ person: id })
const pickTag = (tag: string) => go({ tag })
const pickUntagged = () => go({ untagged: true })

// Entrée : le premier résultat (personne d'abord, puis tag).
const pickFirst = () => {
  if (!q.value) return
  const person = shownPeople.value[0]
  if (person && scanStore.enabled) pickPerson(person.id)
  else if (shownTags.value[0]) pickTag(shownTags.value[0].tag)
}

const clearQuery = () => {
  query.value = ''
  inputRef.value?.focus()
}

const enable = async () => {
  isEnabling.value = true
  try {
    await scanStore.setEnabled(true)
    toast.displaySuccess({ message: 'Reconnaissance activée : tes photos vont être analysées.', hideCloseButton: true })
    scanStore.start({ maxPhotos: mobile.value ? 30 : undefined })
  } catch (error) {
    toast.displayError({ message: error instanceof Error ? error.message : 'Activation impossible, réessaie.' })
  } finally {
    isEnabling.value = false
  }
}

onMounted(async () => {
  loaderStore.hide()
  // PC : prêt à taper. Mobile : pas de clavier qui surgit et masque les personnes.
  if (!mobile.value) inputRef.value?.focus()
  void listMyTags()
    .then((result) => (tags.value = result))
    .catch(() => {})
    .finally(() => (tagsLoaded.value = true))
  await scanStore.refreshStatus()
  if (scanStore.enabled) void loadPeople(true)
})
</script>

<style scoped>
.photos-search {
  max-width: 1080px;
  margin: 0 auto;
}

/* Bandeau : même famille que l'en-tête de la photothèque (MyPhotosHero.vue). */
.photos-search__hero {
  position: relative;
  overflow: hidden;
  margin-bottom: 20px;
  padding: 20px 28px 26px;
  border-radius: var(--pm-radius-xl);
  color: rgb(var(--v-theme-pmWhite));
  background:
    radial-gradient(120% 140% at 0% 0%, rgba(var(--v-theme-pmWhite), var(--pm-alpha-12)) 0%, transparent 55%),
    linear-gradient(
      135deg,
      rgb(var(--v-theme-pmForest)) 0%,
      rgb(var(--v-theme-primary)) 55%,
      rgb(var(--v-theme-pmSage)) 100%
    );
  box-shadow: var(--pm-shadow-lg);
}

.photos-search__glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(40px);
  pointer-events: none;
}

.photos-search__glow--a {
  top: -80px;
  right: -40px;
  width: 260px;
  height: 260px;
  background: rgba(var(--v-theme-pmHoney), var(--pm-alpha-25));
}

.photos-search__glow--b {
  bottom: -120px;
  left: 30%;
  width: 320px;
  height: 220px;
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-12));
}

.photos-search__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
  font-size: var(--pm-text-xs);
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.photos-search__title {
  position: relative;
  margin: 0 0 14px;
  font-size: var(--pm-text-3xl);
  font-weight: 800;
  line-height: 1.1;
}

.photos-search__field {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: 640px;
  height: 56px;
  padding: 0 10px 0 18px;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  box-shadow: var(--pm-shadow-strong);
  cursor: text;
}

.photos-search__field:focus-within {
  box-shadow: var(--pm-ring-focus), var(--pm-shadow-strong);
}

.photos-search__field-icon {
  color: rgb(var(--v-theme-primary));
}

.photos-search__field input {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: 0;
  outline: none;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: var(--pm-text-lg);
}

.photos-search__field input::-webkit-search-cancel-button {
  display: none;
}

.photos-search__section {
  margin: 0 4px 28px;
}

.photos-search__section-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.photos-search__section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: var(--pm-text-xl);
  font-weight: 800;
}

.photos-search__private {
  display: inline-flex;
  white-space: nowrap;
  align-items: center;
  gap: 4px;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.photos-search__muted {
  margin: 0;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.photos-search__intro {
  display: flex;
  gap: 16px;
  padding: 18px 20px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
  border: 1px solid rgba(var(--v-theme-primary), var(--pm-alpha-18));
}

.photos-search__intro-icon {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

.photos-search__tasks {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 10px;
  margin-bottom: 16px;
}

.photos-search__task {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
  color: inherit;
  text-decoration: none;
  font-size: var(--pm-text-sm);
}

a.photos-search__task:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.photos-search__task-icon {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primary));
}

/* Personnes : grille d'avatars ronds qui se soulèvent au survol. */
/* Serrées : beaucoup de personnes tiennent à l'écran. */
.photos-search__people {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
  gap: 6px 2px;
}

.photos-search__person {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 4px 2px;
  border: 0;
  border-radius: var(--pm-radius-lg);
  background: none;
  color: inherit;
  cursor: pointer;
  transition: background 0.15s ease;
}

.photos-search__person :deep(.face-avatar) {
  border: 3px solid rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-md);
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

.photos-search__person:hover :deep(.face-avatar),
.photos-search__person:focus-visible :deep(.face-avatar) {
  transform: translateY(-3px);
  box-shadow: var(--pm-shadow-lg);
}

.photos-search__person-name {
  max-width: 100%;
  margin-top: 2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--pm-text-md);
  font-weight: 700;
}

.photos-search__person-count {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

/* Tags : nuage de pastilles, 3 tailles selon l'usage. Boutons à leur mise en page (taille
   variable, compteur) : PmChip n'a que 2 tailles. */
.photos-search__tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.photos-search__tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 36px;
  padding: 0 14px;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  font: inherit;
  font-size: var(--pm-text-sm);
  font-weight: 700;
  cursor: pointer;
  transition:
    background 0.15s ease,
    border-color 0.15s ease,
    transform 0.15s ease;
}

.photos-search__tag:hover,
.photos-search__tag:focus-visible {
  border-color: rgb(var(--v-theme-primary));
  transform: translateY(-1px);
}

.photos-search__tag--md {
  height: 40px;
  padding: 0 16px;
  font-size: var(--pm-text-md);
}

.photos-search__tag--lg {
  height: 46px;
  padding: 0 20px;
  font-size: var(--pm-text-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
  border-color: rgba(var(--v-theme-primary), var(--pm-alpha-25));
}

.photos-search__tag--untagged {
  border-style: dashed;
}

.photos-search__tag-hash {
  color: rgb(var(--v-theme-primary));
  font-weight: 800;
}

.photos-search__tag-count {
  margin-left: 4px;
  font-weight: 500;
  font-size: var(--pm-text-xs);
  opacity: var(--pm-alpha-60);
  font-variant-numeric: tabular-nums;
}

@media (max-width: 559px) {
  /* Place pour la pastille des notifications, fixée en haut à droite (AppNavMobile.vue). */
  .photos-search__hero {
    padding: 16px 18px 20px;
  }

  /* Rappel déjà dans la présentation et sur la page Personnes : pas sur deux lignes ici. */
  .photos-search__private {
    display: none;
  }

  .photos-search__title {
    font-size: var(--pm-text-2xl);
  }

  .photos-search__field {
    height: 50px;
  }

  .photos-search__field input {
    font-size: var(--pm-text-md);
  }

  .photos-search__intro {
    flex-direction: column;
  }

  /* Mobile : personnes et tags sur une seule ligne qui défile au doigt, jusqu'aux bords de l'écran
     (la ligne déborde des marges de la page), sans barre visible. */
  .photos-search__people,
  .photos-search__tags {
    display: flex;
    flex-wrap: nowrap;
    overflow-x: auto;
    margin: 0 -12px;
    padding: 4px 12px 6px;
    scroll-padding: 0 12px;
    scroll-snap-type: x proximity;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
  }

  .photos-search__people::-webkit-scrollbar,
  .photos-search__tags::-webkit-scrollbar {
    display: none;
  }

  .photos-search__person {
    flex: 0 0 76px;
    scroll-snap-align: start;
  }

  .photos-search__tag {
    flex-shrink: 0;
    white-space: nowrap;
    scroll-snap-align: start;
  }
}
</style>
