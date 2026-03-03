import type { Component } from 'vue'

declare module 'vue-router' {
  interface RouteMeta {
    layout?: Component
    sidebar?: {
      component: Component
      title: string
    }
  }
}
