<template>
  <v-textarea
    v-model="model"
    auto-grow
    rows="2"
    :max-rows="maxLines"
    :maxlength="maxLength"
    :counter="maxLength ? maxLength : undefined"
    :placeholder="placeholder"
    :persistent-placeholder="persistentPlaceholder"
  >
    <template #label>
      <span class="text-body-2">{{ label }}</span>
      <span class="text-red" v-if="required"><strong> *</strong></span>
    </template>
  </v-textarea>
</template>

<script lang="ts" setup>
import { watch } from 'vue'

interface IProps {
  required?: boolean
  label?: string
  placeholder?: string
  maxLength?: number
  maxLines?: number
  persistentPlaceholder?: boolean
}

const props = withDefaults(defineProps<IProps>(), {
  required: false,
  placeholder: '',
  persistentPlaceholder: false
})

const [model] = defineModel<string | null>({
  default: ''
})

// `maxlength` natif ne borne que les caractères, pas le nombre de lignes — et Vuetify n'a pas
// d'équivalent natif pour ça (`max-rows` ne fait que plafonner la hauteur visuelle, une saisie
// ou un collage peut toujours dépasser). On tronque donc nous-mêmes dès que la valeur change.
watch(model, (value) => {
  if (!value) return
  let next = value

  if (props.maxLines) {
    const lines = next.split('\n')
    if (lines.length > props.maxLines) {
      next = lines.slice(0, props.maxLines).join('\n')
    }
  }

  if (props.maxLength && next.length > props.maxLength) {
    next = next.slice(0, props.maxLength)
  }

  if (next !== value) {
    model.value = next
  }
})
</script>
