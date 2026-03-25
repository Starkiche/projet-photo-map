<template>
  <div>
    <div style="position: relative; z-index: 1">
      <v-row class="justify-center">
        <v-col cols="12" md="8">
          <div class="d-flex flex-column bg-primary pa-8 text-center">
            <BaseTypography text="Salut !" text-color="wihte" :variant="ITypographyVariant.h1" />
            <BaseTypography text-color="wihte" :text="BIO_TEXT" :variant="ITypographyVariant.body1" />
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

const BIO_TEXT =
  "J'ai créé ce site pour y exposer mes photos, mes voyages et mes bonnes adresses. Si vous avez envie de voyager, je propose quelques recommandations de lieux où voyager, et des photos pour vous convaincre. Si vous êtes en voyage et voulez profter d'une bonne adresse, j'y expose aussi mes adresses préférées."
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
