<template>
  <!-- Croix du bouton actif de la barre mobile : 4 traits des coins de la case vers l'icône, arrêtés
       avant elle. Coordonnées en % de la case (depuis chaque coin : départ 18 %, arrivée 30 %, 50 =
       centre de l'icône), pour suivre la largeur des boutons. Visible seulement sur le bouton actif,
       où elle apparaît en se resserrant vers l'icône (cf. AppNavMobile.vue). -->
  <svg class="nav-active-cross" aria-hidden="true">
    <line v-for="(l, i) in LINES" :key="i" :x1="`${l[0]}%`" :y1="`${l[1]}%`" :x2="`${l[2]}%`" :y2="`${l[3]}%`" />
  </svg>
</template>

<script setup lang="ts">
const START = 18
const END = 30

const LINES: [number, number, number, number][] = [
  [START, START, END, END],
  [100 - START, START, 100 - END, END],
  [START, 100 - START, END, 100 - END],
  [100 - START, 100 - START, 100 - END, 100 - END]
]
</script>
