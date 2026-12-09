<template>
  <!-- Titre d'une section du profil (Albums préférés, Vitrine, Meilleures adresses, En chiffres) :
       icône dans une pastille, titre et sous-titre à gauche, actions éventuelles à droite (slot
       `actions` : Modifier, Réorganiser…). -->
  <div class="section-head">
    <span class="section-head__icon">
      <v-icon :icon="icon" size="20" />
    </span>
    <div class="section-head__text">
      <h2 class="section-head__title">{{ title }}</h2>
      <p v-if="subtitle" class="section-head__subtitle">{{ subtitle }}</p>
    </div>
    <div v-if="$slots.actions" class="section-head__actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ icon: string; title: string; subtitle?: string }>()
</script>

<style scoped>
.section-head {
  display: flex;
  align-items: center;
  gap: 14px;
  margin: 48px 0 18px;
}

.section-head__icon {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
}

.section-head__text {
  flex: 1 1 0;
  min-width: 0;
}

/* !important : typography.scss impose la taille des h2. */
.section-head__title {
  margin: 0;
  font-size: var(--pm-text-2xl) !important;
  font-weight: 800;
  line-height: 1.2 !important;
}

.section-head__subtitle {
  margin: 2px 0 0;
  font-size: var(--pm-text-md);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.section-head__actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 8px;
}

/* Bouton icône seule (Modifier, Ajouter sur mobile) : bien rond. */
.section-head__actions :slotted(.section-icon-btn) {
  width: 36px !important;
  min-width: 36px !important;
  height: 36px !important;
  padding: 0 !important;
  border-radius: 50% !important;
}

@media (max-width: 559px) {
  .section-head {
    gap: 10px;
    margin-top: 36px;
  }

  .section-head__title {
    font-size: var(--pm-text-xl) !important;
  }

  /* Actions sur la ligne du titre (icônes seules pour Ajouter / Modifier, cf. les sections). */
  .section-head__actions {
    gap: 6px;
  }
}
</style>
