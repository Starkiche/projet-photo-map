<template>
  <v-card class="border-sm rounded w-100 mt-3">
    <v-card-item class="bg-grey200 border-b-sm">
      <v-card-title id="header">
        <v-row>
          <v-col class="d-flex justify-space-between">
            <slot name="header"></slot>
          </v-col>
        </v-row>
      </v-card-title>
    </v-card-item>

    <v-card-text class="py-1">
      <slot name="body"></slot>
      <v-btn-group
        v-for="file in filesList"
        :key="(file as any).name"
        class="border border-blue500 border-opacity-100 me-2 my-1"
        density="compact"
      >
        <BaseBtnPrimary
          class="rounded-e-0 bg-blue50 text-body-3 text"
          borderColor="border-red"
          :prepend-icon="mdiPaperclip"
          density="compact"
          :text="(file as any).name"
          @click="downloadDocument()"
        />
        <BaseBtnPrimary
          class="rounded-s-0 bg-blue50 border-success text-body-3"
          density="compact"
          :icon="mdiClose"
          @click="removeDocument()"
        />
      </v-btn-group>
      <!-- todo: corriger BaseInputFile -->
      <BaseInputFile v-model="filesList" label="Sélectionnez des fichiers" class="d-none" multiple />
      <BaseBtnTertiary prepend-icon="add" text="Importer" @click="importDocument" />
    </v-card-text>
  </v-card>
</template>

<script lang="ts" setup>
import { mdiClose, mdiPaperclip } from '@mdi/js'
import { ref } from 'vue'

const emit = defineEmits(['import-document'])

const filesList = ref([])
const fileInput = ref()

const downloadDocument = () => {
  console.log('TODO downloadDocument')
}

const removeDocument = () => {
  console.log('TODO removeDocument')
}

const importDocument = () => {
  fileInput.value.click()
  emit('import-document')
}
</script>
