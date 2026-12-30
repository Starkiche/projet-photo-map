<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="pick-top-address">
        <div class="d-flex align-center justify-space-between mb-3">
          <div class="pm-text-xl font-weight-medium font-weight-bold">Ajouter une top adresse</div>
          <PmIconBtn :icon="mdiClose" label="Fermer" @click="close()" />
        </div>

        <v-text-field
          v-if="candidates.length > 5"
          v-model="search"
          :prepend-inner-icon="mdiMagnify"
          placeholder="Rechercher une adresse"
          density="compact"
          variant="solo-filled"
          rounded="pill"
          flat
          clearable
          hide-details
          class="mb-3"
        />

        <div v-if="isLoadingList" class="d-flex justify-center py-6">
          <v-progress-circular indeterminate color="primary" />
        </div>

        <div v-else-if="filtered.length" class="pick-top-address__list">
          <button
            v-for="adresse in filtered"
            :key="adresse.id"
            type="button"
            class="pick-top-address__row"
            :disabled="isLoading"
            @click="pick(adresse)"
          >
            <span
              class="pick-top-address__thumb"
              :style="adresse.mainPicSrc ? { backgroundImage: `url(${adressePicThumb(adresse)})` } : { background: typeOf(adresse).hexColor }"
            >
              <v-icon v-if="!adresse.mainPicSrc" :icon="typeOf(adresse).icon" size="20" color="white" />
            </span>
            <span class="pick-top-address__text">
              <span class="pick-top-address__title">{{ adresse.title }}</span>
              <span class="pick-top-address__place">{{ [adresse.city, adresse.country].filter(Boolean).join(', ') }}</span>
            </span>
            <v-progress-circular v-if="pickingId === adresse.id" indeterminate size="20" width="2" color="primary" />
            <v-icon v-else :icon="mdiPlusCircleOutline" color="primaryText" size="20" />
          </button>
        </div>

        <div v-else class="text-center py-6 text-medium-emphasis pm-text-xs">
          {{ candidates.length ? 'Aucune adresse ne correspond à la recherche.' : 'Aucune adresse publique disponible.' }}
        </div>

        <!-- Le backend n'accepte que des adresses publiques en top adresse (visibles par tous sur le
             profil) : on explique pourquoi certaines adresses n'apparaissent pas. -->
        <div v-if="nonPublicCount" class="pm-text-xs text-medium-emphasis mt-3 font-italic">
          {{ nonPublicCount }} adresse{{ nonPublicCount > 1 ? 's' : '' }} non publique{{ nonPublicCount > 1 ? 's' : '' }}
          non proposée{{ nonPublicCount > 1 ? 's' : '' }} : seule une adresse publique peut être mise en avant sur le profil.
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import { useGetAdressesList } from '@/composables/adresses/useGetAdressesList'
import { useToggleTopAddress } from '@/composables/adresses/useToggleTopAddress'
import { adressePicThumb } from '@/helpers/AdressePic.helper'
import useModalStore from '@/stores/modalStore'
import { getAdresseTypeConfig } from '@/views/adressesPage/adresseTypeConfig'
import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'
import { mdiClose, mdiMagnify, mdiPlusCircleOutline } from '@mdi/js'
import { computed, onMounted, ref } from 'vue'

// Choix d'une adresse à mettre en avant sur son profil (HomeTopAddresses.vue) parmi ses adresses
// publiques qui ne le sont pas déjà. La liste de la section se recharge via l'event bus
// TRIGGER_RELOAD_ADRESSES, émis par useToggleTopAddress. Ses adresses sont chargées à l'ouverture (le
// profil ne charge que les top adresses).
const props = defineProps<{ username: string }>()

const { close } = useModalStore()
const { toggleTopAddress, isLoading } = useToggleTopAddress()

const { getAdressesList } = useGetAdressesList()
const addresses = ref<IAdresse[]>([])
const isLoadingList = ref(true)

const search = ref<string | null>('')
const pickingId = ref<number | null>(null)

const candidates = computed(() => addresses.value.filter((a) => a.visibility === 'public' && !a.isTopAddress))
const nonPublicCount = computed(() => addresses.value.filter((a) => a.visibility !== 'public' && !a.isTopAddress).length)

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

const filtered = computed(() => {
  const q = normalize((search.value ?? '').trim())
  if (!q) return candidates.value
  return candidates.value.filter((a) => normalize(`${a.title} ${a.city ?? ''} ${a.country ?? ''}`).includes(q))
})

const typeOf = (adresse: IAdresse) => getAdresseTypeConfig(adresse.typeOfAdress?.[0])

const pick = async (adresse: IAdresse) => {
  pickingId.value = adresse.id
  const ok = await toggleTopAddress(adresse.id, true)
  pickingId.value = null
  if (ok) close()
}

onMounted(async () => {
  try {
    addresses.value = await getAdressesList(props.username)
  } catch {
    // Erreur déjà affichée par le composable.
  } finally {
    isLoadingList.value = false
  }
})
</script>

<style scoped>
.pick-top-address {
  width: 440px;
  max-width: 100%;
  padding: 20px 20px 24px;
}

.pick-top-address__list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 55vh;
  overflow-y: auto;
}

.pick-top-address__row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 8px;
  border-radius: var(--pm-radius-md);
  text-align: left;
  cursor: pointer;
  transition: background 0.15s ease;
}

.pick-top-address__row:hover,
.pick-top-address__row:focus-visible {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
  outline: none;
}

.pick-top-address__thumb {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 48px;
  height: 48px;
  border-radius: var(--pm-radius-md);
  background-size: cover;
  background-position: center;
}

.pick-top-address__text {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
}

.pick-top-address__title,
.pick-top-address__place {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.pick-top-address__title {
  font-size: var(--pm-text-md);
  font-weight: 600;
}

.pick-top-address__place {
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}
</style>
