<template>
  <v-table class="global-table border rounded">
    <thead>
      <slot name="header" />
    </thead>
    <tbody>
      <slot name="body" />
    </tbody>
    <tfoot>
      <slot name="footer" />
    </tfoot>
  </v-table>
</template>
