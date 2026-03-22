<template>
  <div>
    <div style="position: relative; z-index: 1">
      <v-row class="justify-center">
        <v-col cols="12" md="8">
          <div class="d-flex flex-column bg-primary pa-8 text-center">
            <BaseTypography text="Salut !" text-color="wihte" :variant="ITypographyVariant.h1" />
            <BaseTypography
              text-color="wihte"
              text="J'aime prendre des photos en voyage, de bâtiments, de paysages. Mon kiff c'est jouer sur la profondeur de champ, avoir un zoom sympa pour créer de belles photos. Je ne suis certainement pas un vrai photographe, mais en vacances dans de beaux endroits c'est un paisir"
              :variant="ITypographyVariant.body1"
            />
          </div>
        </v-col>
      </v-row>
    </div>
    <img
      src="https://res.cloudinary.com/dpikr7x83/image/upload/q_auto,f_auto/v2/photos/background/mainPage"
      alt=""
      class="full-width-img"
    />
  </div>
</template>

<script setup lang="ts">
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
</script>

<style>
.full-width-img {
  display: block;
  width: calc(100% + 40px);
  margin-left: -20px; /* compense le px-5 du parent */
  height: 480px;
  object-fit: cover;
  margin-top: -80px; /* remonte l'image pour chevaucher le bas du bloc texte */
  position: relative;
  border-top: 8px solid rgb(var(--v-theme-primary));
  border-bottom: 8px solid rgb(var(--v-theme-primary));
  z-index: 0;
}
</style>
