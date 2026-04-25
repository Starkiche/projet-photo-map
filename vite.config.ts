import { fileURLToPath, URL } from 'node:url'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { ViteDevServer } from 'vite'
import type { IncomingMessage, ServerResponse } from 'node:http'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import VueI18nPlugin from '@intlify/unplugin-vue-i18n/vite'
import { viteStaticCopy } from 'vite-plugin-static-copy'

// https://vite.dev/config/
export default defineConfig({
  server: {
    port: 2000,
    middlewareMode: false,
    watch: {
      ignored: ['**/backend/data/**']
    },
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true
      }
    }
  },
  define: {
    CESIUM_BASE_URL: JSON.stringify('/')
  },
  plugins: [
    vue(),
    viteStaticCopy({
      targets: [
        { src: 'node_modules/cesium/Build/Cesium/Workers/*', dest: 'Workers' },
        { src: 'node_modules/cesium/Build/Cesium/ThirdParty/*', dest: 'ThirdParty' },
        { src: 'node_modules/cesium/Build/Cesium/Assets/**', dest: 'Assets' },
        { src: 'node_modules/cesium/Build/Cesium/Widgets/**', dest: 'Widgets' },
      ]
    }),
    vueDevTools(),
    {
      name: 'serve-photos',
      apply: 'serve',
      configureServer(server: ViteDevServer) {
        server.middlewares.use('/photos/', (req: IncomingMessage, res: ServerResponse) => {
          const urlPath = req.url as string
          const fullPath = join('d:\\Martin\\projet-photo\\photoMap-photos', urlPath)
          console.log('[photos] Serving:', fullPath)
          try {
            const data = readFileSync(fullPath)
            const contentType = urlPath.endsWith('.json') ? 'application/json' : 'image/jpeg'
            res.setHeader('Content-Type', contentType)
            res.end(data)
          } catch (err) {
            console.error('[photos] Error:', err)
            res.statusCode = 404
            res.end('Not found')
          }
        })
      }
    },
    {
      name: 'serve-adresses-photos',
      apply: 'serve',
      configureServer(server: ViteDevServer) {
        server.middlewares.use('/adressesPhotos/', (req: IncomingMessage, res: ServerResponse) => {
          const urlPath = req.url as string
          const fullPath = join('d:\\Martin\\projet-photo\\photoMap-adresses', urlPath)
          console.log('[adressesPhotos] Serving:', fullPath)
          try {
            const data = readFileSync(fullPath)
            const contentType = urlPath.endsWith('.json') ? 'application/json' : 'image/jpeg'
            res.setHeader('Content-Type', contentType)
            res.end(data)
          } catch (err) {
            console.error('[adressesPhotos] Error:', err)
            res.statusCode = 404
            res.end('Not found')
          }
        })
      }
    },
    VueI18nPlugin({
      include: [
        fileURLToPath(new URL('./src/locales/**', import.meta.url)),
        fileURLToPath(new URL('./src/layouts/**/locales/**', import.meta.url))
      ]
    })
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  }
})
