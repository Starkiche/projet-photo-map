import { fileURLToPath, URL } from 'node:url'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin, ViteDevServer } from 'vite'
import type { IncomingMessage, ServerResponse } from 'node:http'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import VueI18nPlugin from '@intlify/unplugin-vue-i18n/vite'
import { scanDesignInventory, themeColorNames } from './src/views/adminPage/designSystem/scanDesignInventory'

// Admin › Charte graphique : module « virtual:design-inventory » = inventaire des styles (polices,
// tailles, couleurs, boutons…) calculé à partir des fichiers de src/, recalculé à chaque modification
// en dev. Les fichiers de la page elle-même (designSystem/), les tests et les traductions sont ignorés.
const designInventoryPlugin = (): Plugin => {
  const id = 'virtual:design-inventory'
  const resolvedId = '\0' + id
  const srcDir = fileURLToPath(new URL('./src', import.meta.url))
  const isScanned = (path: string) =>
    /\.(vue|scss|css|ts)$/.test(path) &&
    !/\.(spec|test)\.ts$/.test(path) &&
    !/\.d\.ts$/.test(path) &&
    !/(^|\/)locales\//.test(path) &&
    !path.includes('views/adminPage/designSystem/')
  return {
    name: 'design-inventory',
    resolveId: (source) => (source === id ? resolvedId : undefined),
    load(loadedId) {
      if (loadedId !== resolvedId) return
      const files = (readdirSync(srcDir, { recursive: true }) as string[])
        .map((path) => path.replace(/\\/g, '/'))
        .filter(isScanned)
        .map((path) => ({ path, content: readFileSync(join(srcDir, path), 'utf8') }))
      const themeNames = themeColorNames(readFileSync(join(srcDir, 'plugins/vuetify.ts'), 'utf8'))
      return `export default ${JSON.stringify(scanDesignInventory(files, themeNames))}`
    },
    handleHotUpdate({ file, server }) {
      const relative = file.replace(/\\/g, '/').split('/src/')[1]
      if (!relative || !isScanned(relative)) return
      const module = server.moduleGraph.getModuleById(resolvedId)
      if (module) server.moduleGraph.invalidateModule(module)
    }
  }
}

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
  plugins: [
    vue(),
    vueDevTools(),
    designInventoryPlugin(),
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
        fileURLToPath(new URL('./src/layouts/**/locales/**', import.meta.url)),
        fileURLToPath(new URL('./src/views/**/locales/**', import.meta.url))
      ]
    })
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  }
})
