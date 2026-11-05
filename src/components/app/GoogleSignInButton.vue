<template>
  <!-- Bouton « Continuer avec Google » (Google Identity Services) : le bouton officiel de Google,
       dessiné par leur script dans `buttonRef` (ses règles d'affichage l'imposent). Rien sans ID
       client configuré (VITE_GOOGLE_CLIENT_ID). Émet `credential`, le jeton d'identité à envoyer au
       serveur (authStore.loginWithGoogle). -->
  <div v-if="clientId" class="google-signin">
    <div ref="buttonRef" class="google-signin__button" />
    <p v-if="loadError" class="google-signin__error">La connexion avec Google n'a pas pu se charger.</p>
  </div>
</template>

<script setup lang="ts">
import { googleClientId, loadGoogleIdentity, type GoogleAccountsId } from '@/composables/utils/googleIdentity'
import { onBeforeUnmount, onMounted, ref } from 'vue'

const props = withDefaults(defineProps<{ text?: 'continue_with' | 'signin_with' | 'signup_with' }>(), {
  text: 'continue_with'
})
const emit = defineEmits<{ credential: [credential: string] }>()

const clientId = googleClientId
const buttonRef = ref<HTMLElement>()
const loadError = ref(false)

// Le bouton suit la largeur de son conteneur (Google demande une largeur en px, 400 au plus).
let gis: GoogleAccountsId | null = null
const render = () => {
  const el = buttonRef.value
  if (!el || !gis || !clientId) return
  gis.initialize({ client_id: clientId, callback: ({ credential }) => emit('credential', credential) })
  gis.renderButton(el, {
    type: 'standard',
    theme: 'outline',
    size: 'large',
    shape: 'pill',
    text: props.text,
    logo_alignment: 'center',
    locale: 'fr',
    width: Math.min(400, Math.max(200, Math.round(el.clientWidth)))
  })
}

let resizeObserver: ResizeObserver | null = null
let lastWidth = 0
onMounted(async () => {
  if (!clientId) return
  try {
    gis = await loadGoogleIdentity()
    render()
    resizeObserver = new ResizeObserver(([entry]) => {
      const width = Math.round(entry?.contentRect.width ?? 0)
      if (Math.abs(width - lastWidth) < 8) return
      lastWidth = width
      render()
    })
    if (buttonRef.value) resizeObserver.observe(buttonRef.value)
  } catch {
    loadError.value = true
  }
})

onBeforeUnmount(() => resizeObserver?.disconnect())
</script>

<style scoped>
.google-signin__button {
  display: flex;
  justify-content: center;
  width: 100%;
  min-height: 44px;
}

.google-signin__error {
  margin: 6px 0 0;
  font-size: var(--pm-text-sm);
  text-align: center;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}
</style>
