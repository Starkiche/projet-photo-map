<template>
  <v-container v-if="isHome" class="d-flex align-center py-0 pt-4 mt-16" :fluid="lgAndDown">
    <v-icon color="black300" :icon="mdiHomeOutline" size="small" />
    <v-breadcrumbs class="ms-0 pa-0" :items="breadcrumbs">
      <template v-slot:title="{ item }">
        <div class="d-flex cursor-pointer" @click.prevent="handleBreadcrumbClick(item)">
          <BaseTypography :text="item.title" :variant="ITypographyVariant.body2" class="font-weight-semiBold" />
        </div>
      </template>
      <template v-slot:divider>
        <v-icon color="black300" :icon="mdiChevronRight" />
      </template>
    </v-breadcrumbs>
  </v-container>
</template>

<script setup lang="ts">
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { i18n } from '@/plugins/i18n'
import RouteName from '@/router/RouteName'
import { mdiHomeOutline, mdiChevronRight } from '@mdi/js'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDisplay } from 'vuetify'
import type { RouteLocationNormalized } from 'vue-router'

const { lgAndDown } = useDisplay()
const route = useRoute()
const router = useRouter()

interface IBreadcrumbItem {
  title: string
  routeName?: string
  params?: RouteLocationNormalized['params']
  query?: RouteLocationNormalized['query']
}

interface IRouteMetaData {
  requiresAuth: boolean
  parentBreadcrumb?: {
    name: string
    url: string
  }
}

const isEditMode = computed(() => route.name === RouteName.FINANCING_REQUEST_EDIT)

const handleBreadcrumbClick = (item: IBreadcrumbItem) => {
  if (!item.routeName) return
  router.push({
    name: item.routeName,
    params: item.params || {},
    query: item.query || {}
  })
}

const createParentBreadcrumb = (routeMetaData: IRouteMetaData): IBreadcrumbItem | null => {
  if (routeMetaData.parentBreadcrumb?.name) {
    return {
      title: i18n.global.t(`AppLayoutDefault.routerUrlName.${routeMetaData.parentBreadcrumb?.name}`),
      routeName: routeMetaData.parentBreadcrumb?.name,
      query: { ...route.query }
    }
  }
  return null
}

const createCurrentPageBreadcrumb = (route: RouteLocationNormalized): IBreadcrumbItem => {
  const title =
    route.params.caseRef && isEditMode.value
      ? i18n.global.t(`AppLayoutDefault.routerUrlName.${route.name?.toString()}`) + ' n° ' + route.params.caseRef
      : i18n.global.t(`AppLayoutDefault.routerUrlName.${route.name?.toString()}`)

  return {
    title,
    routeName: String(route.name),
    params: route.params,
    query: route.query
  }
}

const buildBreadcrumbs = (): IBreadcrumbItem[] => {
  const breadcrumbs: IBreadcrumbItem[] = [
    {
      title: i18n.global.t('AppLayoutDefault.routerUrlName.home'),
      routeName: RouteName.HOME
    }
  ]

  const parent = createParentBreadcrumb(route.meta as IRouteMetaData)

  if (parent) breadcrumbs.push(parent)

  const current = createCurrentPageBreadcrumb(route)
  breadcrumbs.push(current)

  return breadcrumbs
}

const breadcrumbs = computed<IBreadcrumbItem[]>(() => buildBreadcrumbs())
const isHome = computed(() => route.fullPath !== '/accueil')
</script>
