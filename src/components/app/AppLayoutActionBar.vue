<template>
  <v-sheet
    class="pa-4 bg-white border-sm rounded-lg d-flex flex-row flex-nowrap pa-4 justify-space-between w-100"
    style="align-items: stretch; overflow-x: auto"
  >
    <div class="d-flex ga-2 left-side" style="align-items: stretch">
      <slot name="left-side"></slot>
    </div>

    <div class="d-flex ga-2 right-side" style="align-items: stretch">
      <slot name="right-side"></slot>
    </div>
  </v-sheet>
</template>
