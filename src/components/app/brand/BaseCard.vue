<template>
  <div :class="`border-s-lg border-opacity-100 rounded border-${color}500`">
    <v-card :class="`mt-3 mb-3 border-sm rounded-s-0 rounded-e`" color="white">
      <template v-if="!mdAndDown">
        <v-card-item class="bg-grey200 border-b-sm">
          <v-card-title id="header">
            <v-row>
              <v-col cols="6" md="9" class="d-flex flex-md-row flex-wrap">
                <slot name="header-left"></slot>
              </v-col>

              <v-col cols="6" md="3" class="d-flex justify-end flex-md-row flex-wrap text-right">
                <slot name="header-right"></slot>
              </v-col>
            </v-row>
          </v-card-title>
        </v-card-item>

        <v-card-text class="py-1">
          <slot name="body"> </slot>
        </v-card-text>

        <v-card-actions v-if="slots.footer" class="d-flex flex-wrap pa-3 pt-0 pb-1 pt-2 border-t-sm">
          <slot name="footer"></slot>
        </v-card-actions>
      </template>

      <template v-else>
        <v-card-item class="pa-0 mt-3 ml-3 mr-3">
          <v-row class="mb-1">
            <v-col cols="9">
              <v-row class="d-flex flex-column">
                <v-col cols="12" class="d-flex flex-md-row pb-0">
                  <v-card-title id="header" class="h-100">
                    <slot name="header-left"></slot>
                  </v-card-title>
                </v-col>

                <v-col>
                  <v-card-text class="py-1 pl-0">
                    <slot name="body"></slot>
                  </v-card-text>
                </v-col>
              </v-row>
            </v-col>

            <v-col cols="3" class="d-flex flex-column align-end ga-1">
              <slot name="custom-slot"></slot>
            </v-col>
          </v-row>
        </v-card-item>

        <v-divider v-if="slots.footer" class="position-absolute w-100" />

        <v-row class="pa-0 pl-3 pr-3 mb-1">
          <v-col>
            <v-card-actions v-if="slots.footer" class="position-static bottom-0 d-flex flex-wrap pt-3 pa-0 ma-0">
              <slot name="footer"></slot>
            </v-card-actions>
          </v-col>
        </v-row>
      </template>
    </v-card>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useDisplay } from 'vuetify'

const { mdAndDown } = useDisplay()

const slots = defineSlots()

const color = computed(() => {
  return 'green'
})
</script>
