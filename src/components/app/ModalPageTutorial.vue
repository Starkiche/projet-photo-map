<template>
  <BaseDialog card-class="page-tutorial-card rounded-lg" card-style="width: 95vw; height: 92vh; max-width: 1400px;">
    <template #dialog-title>
      <div class="d-flex align-center ga-2">
        <v-icon :icon="mdiHelpCircle" />
        <BaseTypography :variant="ITypographyVariant.h3" :text="`Aide — ${pageTitle}`" class="font-weight-bold" />
      </div>
    </template>

    <template #dialog-text>
      <div v-if="isLoading" class="d-flex justify-center align-center" style="height: 100%">
        <v-progress-circular indeterminate color="primary" size="32" />
      </div>

      <div v-else-if="!sections.length" class="d-flex flex-column align-center justify-center text-center pa-8" style="height: 100%">
        <v-icon :icon="mdiHelpCircle" size="40" color="grey" class="mb-3" />
        <BaseTypography text="Aucun tutoriel disponible pour cette page pour l'instant." :variant="ITypographyVariant.body1" class="text-medium-emphasis" />
      </div>

      <!-- Mobile : la sidebar verticale (liste + contact) prenait jusqu'à 40vh rien que pour la
           navigation entre sections, avant même d'arriver au contenu du tutoriel — pénible avec
           6 sections sur un modal déjà contraint en hauteur. Navigation en deux écrans à la place :
           liste plein écran pour choisir une section, puis contenu plein écran avec un bouton
           retour pour revenir à cette liste — jamais les deux à la fois, donc jamais de partage
           d'espace entre navigation et contenu. -->
      <div v-else-if="mobile" class="page-tutorial-layout page-tutorial-layout--mobile">
        <template v-if="mobileSelectedIndex === null">
          <v-list class="page-tutorial-sidebar" nav>
            <v-list-item
              v-for="(section, index) in sections"
              :key="section.title"
              :title="section.title"
              rounded="lg"
              color="primary"
              @click="mobileSelectedIndex = index"
            />
          </v-list>
          <div class="page-tutorial-contact">
            <BaseTypography
              text="Une question, besoin d'aide ? Contactez-nous via photomapdev@proton.me"
              :variant="ITypographyVariant.caption"
              class="text-medium-emphasis font-italic"
              style="font-size: 0.7rem"
            />
            <BaseTypography
              text="Vous pouvez masquer ces boutons tutoriel depuis vos paramètres."
              :variant="ITypographyVariant.caption"
              class="text-medium-emphasis font-italic"
              style="font-size: 0.7rem"
            />
          </div>
        </template>
        <template v-else>
          <div class="page-tutorial-mobile-header">
            <v-btn
              :icon="mdiArrowLeft"
              color="primary"
              variant="flat"
              size="36"
              aria-label="Retour à la liste"
              @click="mobileSelectedIndex = null"
            />
            <BaseTypography
              :text="sections[mobileSelectedIndex]?.title"
              :variant="ITypographyVariant.body1"
              class="font-weight-semiBold"
            />
          </div>
          <div class="page-tutorial-content markdown-content" v-html="sections[mobileSelectedIndex]?.html" />
        </template>
      </div>

      <div v-else class="page-tutorial-layout">
        <div class="page-tutorial-sidebar-wrapper">
          <v-list class="page-tutorial-sidebar" nav>
            <v-list-item
              v-for="(section, index) in sections"
              :key="section.title"
              :active="activeIndex === index"
              :title="section.title"
              rounded="lg"
              color="primary"
              @click="activeIndex = index"
            />
          </v-list>
          <div class="page-tutorial-contact">
            <BaseTypography
              text="Une question, besoin d'aide ? Contactez-nous via photomapdev@proton.me"
              :variant="ITypographyVariant.caption"
              class="text-medium-emphasis font-italic"
              style="font-size: 0.7rem"
            />
            <BaseTypography
              text="Vous pouvez masquer ces boutons tutoriel depuis vos paramètres."
              :variant="ITypographyVariant.caption"
              class="text-medium-emphasis font-italic"
              style="font-size: 0.7rem"
            />
          </div>
        </div>
        <div class="page-tutorial-content markdown-content" v-html="sections[activeIndex]?.html" />
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { tutorialsService } from '@/services/tutorialsService'
import { mdiArrowLeft, mdiHelpCircle } from '@mdi/js'
import { marked } from 'marked'
import { computed, onMounted, ref } from 'vue'
import { useDisplay } from 'vuetify'

const props = defineProps<{ pageKey: string }>()
const { mobile } = useDisplay()

const PAGE_TITLES: Record<string, string> = {
  home: 'Profil',
  albums: 'Liste des albums',
  album: "Détail d'un album",
  adresses: 'Adresses',
  globe: 'Globe',
  explorer: 'Explorer',
  mainPictures: 'Photos à la une'
}
const pageTitle = computed(() => PAGE_TITLES[props.pageKey] ?? props.pageKey)

interface Section {
  title: string
  html: string
}

const isLoading = ref(true)
const sections = ref<Section[]>([])
const activeIndex = ref(0)
// Mobile uniquement : null = liste des sections affichée, sinon index de la section ouverte
// (bouton retour pour repasser à null). Séparé de `activeIndex` (desktop, toujours une section
// affichée à côté de la liste, jamais d'état "aucune sélection").
const mobileSelectedIndex = ref<number | null>(null)

// Une entrée de sous-menu par titre `## ` du Markdown — même convention que le lecteur de docs de
// la page admin (marked + titres de niveau 2), pas de format dédié à inventer côté admin.
function parseSections(raw: string): Section[] {
  if (!raw.trim()) return []
  return raw
    .split(/\n(?=## )/)
    .map((chunk) => chunk.trim())
    .filter((chunk) => chunk.startsWith('## '))
    .map((chunk) => ({
      title: chunk.match(/^## (.+)$/m)?.[1]?.trim() ?? '',
      html: marked(chunk) as string
    }))
}

onMounted(async () => {
  try {
    const { content } = await tutorialsService.getTutorial(props.pageKey, mobile.value ? 'mobile' : 'pc')
    sections.value = parseSections(content)
  } finally {
    isLoading.value = false
  }
})
</script>

<style>
/* Non scopé, volontairement : BaseDialog/VDialog téléporte son contenu hors de l'arbre DOM de ce
   composant (même contrainte déjà rencontrée pour AuthModal.vue/HomeStats.vue) — un `:deep()` en
   <style scoped> ne l'atteindrait jamais. Nom de classe suffisamment spécifique pour ne pas fuiter.
   Cascade de hauteurs nécessaire pour que .page-tutorial-layout (flex, sidebar + contenu) occupe
   bien tout l'espace vertical disponible sous le titre — la hauteur elle-même (quasi tout l'écran,
   pas plein écran : on garde l'appli visible en fond) vient de `card-style` sur BaseDialog. */
.page-tutorial-card {
  display: flex;
  flex-direction: column;
}

/* La classe `.border-b` de BaseDialog pose border-block-end-* (propriété logique), pas
   border-bottom — les deux doivent être neutralisées pour retirer réellement la ligne (même
   bug de fond que AuthModal.vue). */
.page-tutorial-card .v-card-title {
  border-bottom: none !important;
  border-block-end-width: 0 !important;
}

.page-tutorial-card .v-card-text {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
</style>

<style scoped>
.page-tutorial-layout {
  display: flex;
  height: 100%;
  min-height: 0;
}

.page-tutorial-layout--mobile {
  flex-direction: column;
}

/* Bouton retour bien visible (fond rond primary, cf. demande explicite) + titre de la section
   ouverte, remplace la liste tant qu'une section est sélectionnée. */
.page-tutorial-mobile-header {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.page-tutorial-sidebar-wrapper {
  width: 280px;
  flex-shrink: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  border-right: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.page-tutorial-sidebar {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 16px 12px;
}

/* Toujours visible en bas de la sidebar (hors zone scrollable), quel que soit le nombre de
   sections ou la section actuellement sélectionnée. */
.page-tutorial-contact {
  flex-shrink: 0;
  padding: 12px 16px;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.page-tutorial-content {
  flex: 1 1 auto;
  overflow-y: auto;
  padding: 32px 48px;
  max-width: 900px;
}

/* Rendu du Markdown — même feuille de style que le lecteur de docs de la page admin
   (AdminDashboardPage.vue), dupliquée ici plutôt que partagée pour rester indépendante. */
.markdown-content :deep(h2) {
  font-size: 1.3rem;
  font-weight: 700;
  margin-bottom: 0.6em;
}

.markdown-content :deep(h3) {
  font-size: 1.05rem;
  font-weight: 700;
  margin-top: 1.2em;
  margin-bottom: 0.4em;
}

.markdown-content :deep(p) {
  margin-bottom: 0.9em;
  line-height: 1.6;
}

.markdown-content :deep(ul),
.markdown-content :deep(ol) {
  padding-left: 1.5em;
  margin-bottom: 0.9em;
}

.markdown-content :deep(li) {
  margin-bottom: 0.35em;
  line-height: 1.6;
}

.markdown-content :deep(img) {
  max-width: 100%;
  border-radius: 12px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
  margin: 0.75em 0 1.25em;
  display: block;
}

.markdown-content :deep(code) {
  font-family: monospace;
  font-size: 0.85em;
  background: rgba(var(--v-theme-surface-variant), 0.6);
  padding: 0.1em 0.35em;
  border-radius: 4px;
}

.markdown-content :deep(a) {
  color: rgb(var(--v-theme-primary));
}

/* Padding resserré (48px de marge horizontale n'a de sens que sur un large panneau desktop). */
.page-tutorial-layout--mobile .page-tutorial-content {
  padding: 20px;
}
</style>
