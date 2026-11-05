<template>
  <!-- Boucle : des pubs s'invitent sur un album, sont barrées puis éjectées, et l'album reste seul. -->
  <div class="noads-anim" :class="{ 'noads-anim--active': active }" aria-hidden="true">
    <div class="noads-anim__page">
      <div class="noads-anim__bar"><span /><span /><span /></div>
      <div class="noads-anim__content">
        <div class="noads-anim__photo">
          <v-icon :icon="mdiImageOutline" size="24" color="white" />
        </div>
        <div class="noads-anim__lines">
          <span style="width: 80%" />
          <span style="width: 60%" />
          <span style="width: 70%" />
        </div>
      </div>
    </div>

    <div class="noads-anim__ad noads-anim__ad--banner">
      <v-icon :icon="mdiBullhornOutline" size="16" />
      <span>PUBLICITÉ</span>
      <svg class="noads-anim__strike" viewBox="0 0 100 100" preserveAspectRatio="none">
        <path d="M0 0 L100 100 M100 0 L0 100" vector-effect="non-scaling-stroke" />
      </svg>
    </div>
    <div class="noads-anim__ad noads-anim__ad--side">
      <span>PUB</span>
      <svg class="noads-anim__strike" viewBox="0 0 100 100" preserveAspectRatio="none">
        <path d="M0 0 L100 100 M100 0 L0 100" vector-effect="non-scaling-stroke" />
      </svg>
    </div>

    <div class="noads-anim__badge">
      <v-icon :icon="mdiCheckDecagram" size="18" />
      <span>0 pub</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { mdiBullhornOutline, mdiCheckDecagram, mdiImageOutline } from '@mdi/js'

defineProps<{ active: boolean }>()
</script>

<style scoped>
.noads-anim {
  --noads-loop: 6s;
  position: relative;
  height: 170px;
  margin-top: 20px;
}

.noads-anim__page {
  height: 100%;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-90));
  overflow: hidden;
  box-shadow: var(--pm-shadow-lg);
}

.noads-anim__bar {
  display: flex;
  gap: 5px;
  padding: 8px 10px;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-8));
}

.noads-anim__bar span {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-18));
}

.noads-anim__content {
  display: flex;
  gap: 14px;
  padding: 14px;
}

.noads-anim__photo {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 42%;
  height: 112px;
  border-radius: var(--pm-radius-md);
  background: linear-gradient(135deg, rgb(var(--v-theme-pmOrange)) 0%, rgb(var(--v-theme-pmBrick)) 55%, rgb(var(--v-theme-pmPlum)) 100%);
}

.noads-anim__lines {
  display: flex;
  flex-direction: column;
  gap: 10px;
  flex: 1;
  padding-top: 6px;
}

.noads-anim__lines span {
  height: 9px;
  border-radius: var(--pm-radius-xs);
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-12));
}

.noads-anim__ad {
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border-radius: var(--pm-radius-sm);
  background: rgb(var(--v-theme-pmYellow));
  color: rgb(var(--v-theme-pmUmber));
  font-size: var(--pm-text-xs);
  font-weight: 800;
  letter-spacing: 0.08em;
  box-shadow: var(--pm-shadow-strong);
  opacity: 0;
  animation: noads-ad var(--noads-loop) ease-in-out infinite paused;
}

.noads-anim__ad--banner {
  top: 34px;
  left: 10%;
  right: 10%;
  height: 40px;
}

.noads-anim__ad--side {
  right: 14px;
  bottom: 14px;
  width: 70px;
  height: 56px;
  animation-delay: 0.35s;
}

/* Croix rouge qui barre la pub avant son éjection — en SVG étiré d'un coin à l'autre, pour coller
   à n'importe quel format de pub. */
.noads-anim__strike {
  position: absolute;
  inset: 4px;
  width: calc(100% - 8px);
  height: calc(100% - 8px);
  overflow: visible;
  animation: noads-strike var(--noads-loop) ease-out infinite paused;
  animation-delay: inherit;
  transform: scale(0);
}

.noads-anim__strike path {
  fill: none;
  stroke: rgb(var(--v-theme-pmRed));
  stroke-width: 4;
  stroke-linecap: round;
}

.noads-anim__badge {
  position: absolute;
  top: 50%;
  left: 50%;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-pmWine));
  color: white;
  font-weight: 800;
  box-shadow: var(--pm-shadow-strong);
  opacity: 0;
  transform: translate(-50%, -50%) scale(0.5);
  animation: noads-badge var(--noads-loop) ease-out infinite paused;
}

.noads-anim--active .noads-anim__ad,
.noads-anim--active .noads-anim__strike,
.noads-anim--active .noads-anim__badge {
  animation-play-state: running;
}

@keyframes noads-ad {
  0% {
    opacity: 0;
    transform: translateY(-12px) scale(0.9);
  }
  8%,
  44% {
    opacity: 1;
    transform: none;
  }
  54%,
  100% {
    opacity: 0;
    transform: translateY(30px) scale(0.6) rotate(-8deg);
  }
}

@keyframes noads-strike {
  0%,
  24% {
    transform: scale(0);
  }
  32%,
  100% {
    transform: scale(1);
  }
}

@keyframes noads-badge {
  0%,
  56% {
    opacity: 0;
    transform: translate(-50%, -50%) scale(0.5);
  }
  64% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1.1);
  }
  70%,
  90% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -50%) scale(1);
  }
}

/* Sans animation : directement l'état final, l'album sans pub et le badge. */
@media (prefers-reduced-motion: reduce) {
  .noads-anim__ad,
  .noads-anim__strike {
    animation: none;
    opacity: 0;
  }

  .noads-anim__badge {
    animation: none;
    opacity: 1;
    transform: translate(-50%, -50%);
  }
}
</style>
