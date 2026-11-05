<template>
  <!-- Un sujet du centre d'aide : contenu en grand (Markdown + captures), puis les autres sujets
       de la catégorie et précédent / suivant. Admin : bouton Modifier. -->
  <div class="topic-page">
    <router-link :to="{ name: RouteName.HELP }" class="topic-back">
      <v-icon :icon="mdiArrowLeft" size="18" />
      Aide
    </router-link>

    <div v-if="isLoading" class="d-flex justify-center py-10">
      <v-progress-circular indeterminate color="primary" />
    </div>

    <div v-else-if="!topic" class="topic-missing">
      <v-icon :icon="mdiHelpCircleOutline" size="40" class="mb-2" />
      <div class="font-weight-bold">Ce sujet n'existe pas ou plus.</div>
    </div>

    <template v-else>
      <header class="topic-header">
        <span class="topic-header__icon"><v-icon :icon="helpIcon(topic.icon)" size="30" /></span>
        <div class="flex-grow-1">
          <div class="topic-header__category">{{ topic.category.title }}</div>
          <h1 class="topic-header__title">{{ topic.title }}</h1>
          <p v-if="topic.summary" class="topic-header__summary">{{ topic.summary }}</p>
        </div>
        <BaseBtnPrimary
          v-if="authStore.isAdmin"
          text="Modifier"
          variant="tonal"
          size="small"
          :prepend-icon="mdiPencilOutline"
          @click="openEditor()"
        />
      </header>
      <div v-if="!topic.published" class="topic-draft">Brouillon : visible par les admins seulement.</div>

      <article class="topic-content">
        <HelpMarkdown :content="topic.content" />
      </article>

      <nav class="topic-nav">
        <router-link v-if="previous" :to="topicRoute(previous)" class="topic-nav__link">
          <v-icon :icon="mdiChevronLeft" size="20" />
          <span><small>Précédent</small>{{ previous.title }}</span>
        </router-link>
        <span v-else />
        <router-link v-if="next" :to="topicRoute(next)" class="topic-nav__link topic-nav__link--next">
          <span><small>Suivant</small>{{ next.title }}</span>
          <v-icon :icon="mdiChevronRight" size="20" />
        </router-link>
      </nav>

      <section v-if="otherTopics.length" class="topic-related">
        <h2 class="topic-related__title">Dans « {{ topic.category.title }} »</h2>
        <div class="topic-related__list">
          <router-link v-for="other in otherTopics" :key="other.id" :to="topicRoute(other)" class="topic-related__item">
            <v-icon :icon="helpIcon(other.icon)" size="20" class="topic-related__icon" />
            <span>{{ other.title }}</span>
          </router-link>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import RouteName from '@/router/RouteName'
import { helpService, type HelpTopic, type HelpTopicSummary } from '@/services/helpService'
import { useAuthStore } from '@/stores/authStore'
import { useLoaderStore } from '@/stores/loaderStore'
import useModalStore from '@/stores/modalStore'
import { mdiArrowLeft, mdiChevronLeft, mdiChevronRight, mdiHelpCircleOutline, mdiPencilOutline } from '@mdi/js'
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import HelpMarkdown from './components/HelpMarkdown.vue'
import ModalHelpTopicEditor from './components/ModalHelpTopicEditor.vue'
import { helpIcon } from './helpIcons'

const props = defineProps<{ slug: string }>()

const authStore = useAuthStore()
const modalStore = useModalStore()
const router = useRouter()

const topic = ref<HelpTopic | null>(null)
const isLoading = ref(true)

const topicRoute = (t: HelpTopicSummary) => ({ name: RouteName.HELP_TOPIC, params: { slug: t.slug } })
const currentIndex = computed(() => topic.value?.siblings.findIndex((s) => s.id === topic.value?.id) ?? -1)
const previous = computed(() => (currentIndex.value > 0 ? topic.value?.siblings[currentIndex.value - 1] : undefined))
const next = computed(() => (currentIndex.value >= 0 ? topic.value?.siblings[currentIndex.value + 1] : undefined))
const otherTopics = computed(() => topic.value?.siblings.filter((s) => s.id !== topic.value?.id) ?? [])

const load = async () => {
  isLoading.value = true
  try {
    topic.value = await helpService.topic(props.slug)
  } catch {
    topic.value = null
  } finally {
    isLoading.value = false
    useLoaderStore().hide()
    window.scrollTo({ top: 0 })
  }
}
watch(() => props.slug, load, { immediate: true })

const openEditor = async () => {
  if (!topic.value) return
  const categories = await helpService.list()
  modalStore.open({
    component: ModalHelpTopicEditor,
    componentProps: {
      categories,
      topic: topic.value,
      onSaved: (saved: HelpTopicSummary | null) => {
        if (saved) load()
        else router.push({ name: RouteName.HELP })
      }
    }
  })
}
</script>

<style scoped>
.topic-page {
  max-width: 860px;
  margin: 0 auto;
  padding: 20px 16px 96px;
}

.topic-back {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 16px;
  font-size: var(--pm-text-md);
  font-weight: 700;
  color: rgb(var(--v-theme-primary));
  text-decoration: none;
}

.topic-missing {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 48px 0;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.topic-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 20px;
}

.topic-header__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 60px;
  height: 60px;
  flex-shrink: 0;
  border-radius: var(--pm-radius-lg);
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

.topic-header__category {
  font-size: var(--pm-text-xs);
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-primary));
}

.topic-header__title {
  margin: 2px 0 4px;
  font-size: var(--pm-text-3xl);
  font-weight: 800;
  line-height: 1.2;
}

.topic-header__summary {
  margin: 0;
  font-size: var(--pm-text-lg);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.topic-draft {
  margin-bottom: 16px;
  padding: 8px 14px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-warning), var(--pm-alpha-18));
  font-size: var(--pm-text-sm);
  font-weight: 700;
}

.topic-content {
  padding: 22px 24px;
  border-radius: var(--pm-radius-xl);
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-md);
}

@media (max-width: 600px) {
  .topic-header__title {
    font-size: var(--pm-text-2xl);
  }

  .topic-content {
    padding: 16px;
  }
}

.topic-nav {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin: 20px 0 28px;
}

.topic-nav__link {
  display: flex;
  align-items: center;
  gap: 6px;
  max-width: 48%;
  padding: 10px 14px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
  color: inherit;
  font-weight: 700;
  font-size: var(--pm-text-md);
  text-decoration: none;
}

.topic-nav__link span {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.topic-nav__link small {
  font-weight: 600;
  font-size: var(--pm-text-2xs);
  color: rgb(var(--v-theme-primary));
}

.topic-nav__link--next {
  text-align: right;
}

.topic-related__title {
  margin: 0 0 10px;
  font-size: var(--pm-text-lg);
  font-weight: 800;
}

.topic-related__list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 8px;
}

.topic-related__item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  border-radius: var(--pm-radius-md);
  color: inherit;
  font-size: var(--pm-text-md);
  font-weight: 600;
  text-decoration: none;
}

.topic-related__item:hover {
  border-color: rgba(var(--v-theme-primary), var(--pm-alpha-50));
}

.topic-related__icon {
  color: rgb(var(--v-theme-primary));
}
</style>
