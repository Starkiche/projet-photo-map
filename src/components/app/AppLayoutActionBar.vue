<template>
  <v-sheet
    class="pa-4 bg-white border-sm rounded-lg d-flex flex-row flex-wrap pa-4 justify-space-between align-center w-100"
  >
    <div class="d-flex ga-2 left-side">
      <slot name="left-side"></slot>
    </div>

    <div class="d-flex ga-2 right-side">
      <slot name="right-side"></slot>
    </div>
  </v-sheet>
</template>
