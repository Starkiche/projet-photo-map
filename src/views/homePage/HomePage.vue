<template>
  <v-container fluid class="pa-0">
    <v-img src="/photos/hero.jpg" height="80vh" gradient="to bottom, rgba(0,0,0,0.3), rgba(0,0,0,0.8)">
      <v-row class="fill-height align-end">
        <v-col>
          <v-typography variant="h2" class="white--text">Martin – Photographe</v-typography>
        </v-col>
      </v-row>
    </v-img>

    <v-row dense>
      <v-col v-for="photo in photosPreview" :key="photo.id" cols="12" sm="6" md="4">
        <v-img :src="photo.src" height="300" cover></v-img>
      </v-col>
    </v-row>
  </v-container>
</template>
