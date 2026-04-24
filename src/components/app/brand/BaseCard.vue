<template>
  <v-card :class="['rounded', noMargin ? '' : 'mt-3 mb-3']" color="white" style="border: 3px solid rgb(var(--v-theme-primary)) !important">
    <template v-if="!mdAndDown">
      <v-card-item :class="`${headerBgClass} border-b-sm`">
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
      <v-card-item :class="`pa-3 ${headerBgClass} border-b-sm`">
        <v-row>
          <v-col cols="9">
            <v-card-title id="header" class="h-100 pa-0">
              <slot name="header-left"></slot>
            </v-card-title>
          </v-col>
          <v-col cols="3" class="d-flex flex-column align-end ga-1">
            <slot name="header-right"></slot>
            <slot name="custom-slot"></slot>
          </v-col>
        </v-row>
      </v-card-item>

      <v-card-text class="py-1">
        <slot name="body"></slot>
      </v-card-text>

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
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'

interface Props {
  headerBgClass?: string
  noMargin?: boolean
}

const { headerBgClass = 'bg-grey200', noMargin = false } = defineProps<Props>()

const { mdAndDown } = useDisplay()

const slots = defineSlots()
</script>
