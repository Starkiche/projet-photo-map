<template>
  <!-- Cadre de smartphone autour d'une capture mobile, tout en CSS : coque noire arrondie, boutons
       sur les côtés, barre d'état (heure, réseau, batterie) avec l'encoche au milieu, puis la
       capture en dessous, dans sa proportion d'origine. -->
  <div class="phone-frame">
    <div class="phone-frame__screen">
      <div class="phone-frame__status">
        <span class="phone-frame__time">9:41</span>
        <span class="phone-frame__island" />
        <span class="phone-frame__icons">
          <v-icon :icon="mdiSignalCellular3" size="13" />
          <v-icon :icon="mdiWifi" size="13" />
          <v-icon :icon="mdiBattery" size="15" class="phone-frame__battery" />
        </span>
      </div>
      <img :src="src" :alt="alt" class="phone-frame__img" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { mdiBattery, mdiSignalCellular3, mdiWifi } from '@mdi/js'

defineProps<{ src: string; alt: string }>()
</script>

<style scoped>
.phone-frame {
  position: relative;
  width: 100%;
  max-width: 290px;
  margin: 0 auto;
  padding: 9px;
  border-radius: var(--pm-radius-xl);
  background: linear-gradient(145deg, rgb(var(--v-theme-pmGraphite)) 0%, rgb(var(--v-theme-pmBlack)) 60%, rgb(var(--v-theme-pmInk)) 100%);
  box-shadow:
    var(--pm-ring), var(--pm-shadow-lg);
}

/* Boutons : volume à gauche (deux), alimentation à droite. */
.phone-frame::before,
.phone-frame::after {
  content: '';
  position: absolute;
  width: 3px;
  border-radius: 2px;
  background: rgb(var(--v-theme-pmGraphite));
}

.phone-frame::before {
  left: -3px;
  top: 22%;
  height: 52px;
  box-shadow: 0 64px 0 rgb(var(--v-theme-pmGraphite));
}

.phone-frame::after {
  right: -3px;
  top: 28%;
  height: 76px;
}

.phone-frame__screen {
  overflow: hidden;
  border-radius: var(--pm-radius-xl);
  background: white;
}

.phone-frame__status {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 34px;
  padding: 0 22px 0 26px;
  color: rgb(var(--v-theme-pmBlack));
  font-size: var(--pm-text-xs);
  font-weight: 700;
}

.phone-frame__island {
  position: absolute;
  top: 8px;
  left: 50%;
  width: 34%;
  height: 20px;
  border-radius: var(--pm-radius-md);
  background: rgb(var(--v-theme-pmBlack));
  transform: translateX(-50%);
}

.phone-frame__icons {
  display: flex;
  align-items: center;
  gap: 3px;
}

.phone-frame__battery {
  transform: rotate(90deg);
}

.phone-frame__img {
  display: block;
  width: 100%;
  height: auto;
}
</style>
