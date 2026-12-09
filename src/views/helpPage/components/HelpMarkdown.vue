<template>
  <!-- Contenu Markdown d'un sujet d'aide (saisi par les admins). Un clic sur une capture l'ouvre
       en grand dans la visionneuse (zoom) ; un lien interne (ex. « /premium ») navigue dans le site
       sans recharger la page. -->
  <!-- Clics des liens du contenu interceptés ici (délégation) ; les liens restent des <a> accessibles. -->
  <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/no-static-element-interactions -->
  <div class="help-markdown" @click="onClick" v-html="html" />
</template>

<script setup lang="ts">
import type { IPhoto } from '@/interfaces/IPhoto'
import useModalStore from '@/stores/modalStore'
import ModalOpenPhoto from '@/views/mainPicturesPage/components/ModalOpenPhoto.vue'
import { marked } from 'marked'
import { computed } from 'vue'
import { useRouter } from 'vue-router'

const props = defineProps<{ content: string }>()
const modalStore = useModalStore()
const router = useRouter()

const html = computed(() => marked.parse(props.content ?? '', { async: false, gfm: true }) as string)

const onClick = (e: MouseEvent) => {
  const target = e.target as HTMLElement
  const link = target.closest('a')
  const href = link?.getAttribute('href')
  if (href?.startsWith('/') && !href.startsWith('//')) {
    e.preventDefault()
    router.push(href)
    return
  }
  if (target.tagName !== 'IMG') return
  const src = (target as HTMLImageElement).src
  const photo = { id: 1, url: src, full: src, title: '' } as unknown as IPhoto
  modalStore.open({
    component: ModalOpenPhoto,
    componentProps: { photos: [photo], startIndex: 0, singlePicture: true, hidePhotoInfo: true, readOnly: true }
  })
}
</script>

<style scoped>
.help-markdown {
  font-size: var(--pm-text-lg);
  line-height: 1.65;
  overflow-wrap: anywhere;
}

.help-markdown :deep(h2) {
  margin: 28px 0 10px;
  font-size: var(--pm-text-xl);
  font-weight: 800;
}

.help-markdown :deep(h3) {
  margin: 22px 0 8px;
  font-size: var(--pm-text-lg);
  font-weight: 700;
}

.help-markdown :deep(p) {
  margin: 0 0 12px;
}

.help-markdown :deep(ul),
.help-markdown :deep(ol) {
  margin: 0 0 14px;
  padding-left: 22px;
}

.help-markdown :deep(li + li) {
  margin-top: 4px;
}

.help-markdown :deep(strong) {
  font-weight: 700;
}

.help-markdown :deep(a) {
  color: rgb(var(--v-theme-primaryText));
}

.help-markdown :deep(blockquote) {
  margin: 0 0 14px;
  padding: 10px 14px;
  border-left: 3px solid rgb(var(--v-theme-primary));
  border-radius: 0 var(--pm-radius-md) var(--pm-radius-md) 0;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.help-markdown :deep(blockquote p) {
  margin: 0;
}

.help-markdown :deep(img) {
  display: block;
  max-width: 100%;
  margin: 12px auto 16px;
  border-radius: var(--pm-radius-md);
  box-shadow: var(--pm-shadow-md);
  cursor: zoom-in;
}

.help-markdown :deep(table) {
  width: 100%;
  margin: 0 0 16px;
  border-collapse: collapse;
  font-size: var(--pm-text-md);
}

.help-markdown :deep(th),
.help-markdown :deep(td) {
  padding: 8px 10px;
  border-bottom: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
  text-align: left;
}

.help-markdown :deep(th) {
  font-weight: 700;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.help-markdown :deep(code) {
  padding: 1px 6px;
  border-radius: var(--pm-radius-sm);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  font-size: 0.875em;
}
</style>
