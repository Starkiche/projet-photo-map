<template>
  <v-container class="pa-0 ma-0">
    <v-row v-if="slots['banner']">
      <v-col>
        <slot name="banner"></slot>
      </v-col>
    </v-row>

    <v-row v-if="slots['action-bar']">
      <v-col>
        <slot name="action-bar"></slot>
      </v-col>
    </v-row>

    <v-row>
      <v-col v-if="slots['secondaryMenu']" :cols="mobile ? '12' : '3'">
        <v-sheet class="bg-transparent fill-height" :class="hasContainer ? 'pa-4 bg-white border-sm rounded-lg' : ''">
          <slot name="secondaryMenu"></slot>
        </v-sheet>
      </v-col>

      <v-col :cols="mobile || !slots['secondaryMenu'] ? '12' : '9'">
        <v-sheet class="bg-transparent" :class="hasContainer ? 'pa-4 bg-white border-sm rounded-lg' : ''">
          <RouterView v-slot="{ Component, route }">
            <KeepAlive>
              <Transition name="fade" mode="out-in">
                <component :is="Component" :key="route.path" />
              </Transition>
            </KeepAlive>
          </RouterView>
        </v-sheet>
      </v-col>
    </v-row>
  </v-container>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'

interface IProps {
  hasContainer?: boolean
}

withDefaults(defineProps<IProps>(), {
  hasContainer: true
})

const { mobile } = useDisplay()
const slots = defineSlots()
</script>
