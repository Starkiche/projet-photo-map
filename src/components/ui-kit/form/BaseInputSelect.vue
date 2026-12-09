<template>
  <v-select v-bind="$attrs" clearable>
    <template v-if="label" #label>
      <span class="pm-text-xs">{{ label }}</span>
      <span class="text-red" v-if="required"><strong> *</strong></span>
    </template>
    <template v-slot:selection="{ item }">
      <v-img alt="" v-if="item?.asset" :src="item.asset" width="24px" height="18px" class="me-2 flex-grow-0" cover />
      {{ item?.title }}
    </template>
    <template v-slot:item="{ props, item }">
      <v-list-item v-bind="props" class="pm-text-xs">
        <template #title>
          <div class="d-flex align-center ga-2">
            <img
              v-if="item?.asset"
              :src="item.asset"
              alt=""
              style="width: 24px; height: 18px; object-fit: cover; border-radius: 2px; flex-shrink: 0"
            />
            {{ item.title }}
          </div>
        </template>
      </v-list-item>
    </template>
  </v-select>
</template>

<script lang="ts" setup>
interface IProps {
  required?: boolean
  label?: string
}

withDefaults(defineProps<IProps>(), {
  required: false
})

defineOptions({
  inheritAttrs: false
})
</script>
