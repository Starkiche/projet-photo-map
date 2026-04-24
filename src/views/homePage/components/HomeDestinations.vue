<template>
  <div>
    <div class="mt-8">
      <v-divider color="primary" :content-offset="[12, 2.5]" opacity="1" thickness="2">
        <v-avatar class="border border-primary border-opacity-100" :icon="mdiMapSearch" size="36" />
      </v-divider>
    </div>
    <div class="text-center mb-6">
      <BaseTypography
        class="text-black300 font-weight-bold my-3"
        text="Envie de partir en voyage ?"
        :variant="ITypographyVariant.h3"
      />
      <BaseTypography
        class="text-black500"
        text="Les destinations que j'ai visitées :"
        :variant="ITypographyVariant.body1"
      />
    </div>
    <div class="destinations-wrapper">
      <div class="destinations-grid">
        <div
          v-for="lieu in mainLieux"
          :key="lieu.id"
          class="destination-card cursor-pointer"
          @click="goToDestinations()"
        >
          <img :src="lieu.photo" :alt="lieu.nom" class="destination-img" />
          <div class="destination-overlay">
            <BaseTypography
              :text="lieu.titreAffiche || lieu.nom"
              :variant="ITypographyVariant.h3"
              class="destination-name"
            />
            <BaseTypography
              v-if="lieu.pays"
              :text="lieu.pays"
              :variant="ITypographyVariant.body2"
              class="destination-pays"
            />
          </div>
        </div>
      </div>
      <div v-if="previewLieux.length" style="position: relative; margin-top: 12px">
        <div class="destinations-grid" style="pointer-events: none">
          <div v-for="lieu in previewLieux" :key="lieu.id" class="destination-card">
            <img :src="lieu.photo" :alt="lieu.nom" class="destination-img" />
            <div class="destination-overlay">
              <BaseTypography
                :text="lieu.titreAffiche || lieu.nom"
                :variant="ITypographyVariant.h3"
                class="destination-name"
              />
              <BaseTypography
                v-if="lieu.pays"
                :text="lieu.pays"
                :variant="ITypographyVariant.body2"
                class="destination-pays"
              />
            </div>
          </div>
        </div>
        <div class="preview-gradient" />
        <div
          style="
            position: absolute;
            top: 50%;
            left: 0;
            right: 0;
            transform: translateY(-50%);
            display: flex;
            justify-content: center;
            z-index: 1;
          "
        >
          <BaseBtnPrimary text="Voir toutes les destinations" :append-icon="mdiPlus" @click="goToDestinations()" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ILieu } from '@/interfaces/ILieu'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { mdiMapSearch, mdiPlus } from '@mdi/js'
import { computed } from 'vue'
import { useDisplay } from 'vuetify'

const props = defineProps<{ lieux: ILieu[] }>()

const { sm, mobile } = useDisplay()

const uniqueCountryLieux = computed(() => {
  const seen = new Set<string>()
  const result = props.lieux
    .filter((l) => l.photo)
    .filter((l) => {
      const key = l.pays || l.nom
      if (seen.has(key)) {
        return false
      }
      seen.add(key)
      return true
    })
    .slice(0, 6)
  return result
})

const mainLieux = computed(() => uniqueCountryLieux.value.slice(0, mobile.value ? 2 : sm.value ? 2 : 3))
const previewLieux = computed(() => mobile.value ? uniqueCountryLieux.value.slice(2, 3) : uniqueCountryLieux.value.slice(sm.value ? 2 : 3))

const goToDestinations = () => {
  router.push({ name: RouteName.DESTINATIONS })
}
</script>

<style>
.destinations-wrapper {
  max-width: 900px;
  margin: 0 auto;
  width: 100%;
}

.destinations-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}

@media (max-width: 959px) {
  .destinations-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 599px) {
  .destinations-grid {
    grid-template-columns: 1fr;
  }
}

.destination-card {
  position: relative;
  border-radius: 8px;
  overflow: hidden;
  aspect-ratio: 4/3;
}

.destination-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.3s ease;
  display: block;
}

.destination-card:hover .destination-img {
  transform: scale(1.05);
}

.destination-overlay {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.7) 0%, transparent 100%);
  padding: 16px 12px 12px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.destination-name {
  color: white !important;
  font-weight: 700;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.5);
}

.destination-pays {
  color: rgba(255, 255, 255, 0.85) !important;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.4);
}
</style>
