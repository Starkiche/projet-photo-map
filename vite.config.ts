import { fileURLToPath, URL } from 'node:url'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin, ViteDevServer } from 'vite'
import type { IncomingMessage, ServerResponse } from 'node:http'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vuetify from 'vite-plugin-vuetify'
import vueDevTools from 'vite-plugin-vue-devtools'
import VueI18nPlugin from '@intlify/unplugin-vue-i18n/vite'
import { scanDesignInventory, themeColorNames } from './src/views/adminPage/designSystem/scanDesignInventory'
import type { Plugin as PostcssPlugin } from 'postcss'
import { isVuetifySizingSelector, mapOpacityValue, mapRadiusValue, mapShadowValue, mapTextSizeValue } from './src/assets/styles/designTokens'

// Charte graphique, une seule source : dans le CSS de Vuetify, les arrondis, les ombres, les
// tailles de texte et les opacités écrits en dur (4px, 24px, élévations, 0.875rem, 0.38…) sont remplacés au build par les
// variables de l'échelle (--pm-radius-…, --pm-shadow-…, --pm-text-…, tokens.scss), avec la même
// correspondance que pour le code de l'appli (src/assets/styles/designTokens.ts). Pour le texte,
// les sélecteurs où font-size dimensionne une icône ou un avatar sont laissés tels quels.
const TEXT_SIZE_PROPS = ['font-size', '--v-btn-size', '--v-chip-size']
const OPACITY_PROPS = ['opacity', '--v-border-opacity', '--v-overlay-opacity', '--v-activated-opacity']
const vuetifyTokensPostcss = (): PostcssPlugin => ({
  postcssPlugin: 'pm-vuetify-tokens',
  Declaration(decl) {
    const file = decl.source?.input.file?.replace(/\\/g, '/') ?? ''
    if (!file.includes('/node_modules/vuetify/')) return
    let mapped: string | null = null
    if (decl.prop === 'border-radius') mapped = mapRadiusValue(decl.value)
    else if (decl.prop === 'box-shadow') mapped = mapShadowValue(decl.value, { rings: false })
    else if (OPACITY_PROPS.includes(decl.prop)) mapped = mapOpacityValue(decl.value)
    else if (TEXT_SIZE_PROPS.includes(decl.prop)) {
      const selector = decl.parent && 'selector' in decl.parent ? String(decl.parent.selector) : ''
      // Bouton rond à icône : --v-btn-size dimensionne l'icône.
      if (!isVuetifySizingSelector(selector) && !selector.includes('v-btn--icon')) mapped = mapTextSizeValue(decl.value)
    }
    if (mapped) decl.value = mapped
  }
})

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
      // Couleurs du thème : palette fixe (assets/styles/palette.ts) + thème clair (plugins/vuetify.ts).
      const themeNames = themeColorNames(
        readFileSync(join(srcDir, 'assets/styles/palette.ts'), 'utf8') + readFileSync(join(srcDir, 'plugins/vuetify.ts'), 'utf8')
      )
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
  css: {
    postcss: {
      plugins: [vuetifyTokensPostcss()]
    }
  },
  build: {
    rollupOptions: {
      output: {
        // Leaflet et leaflet.markercluster dans un même fichier, Leaflet en premier. markercluster
        // (ancien format UMD) lit `window.L`, posé par Leaflet à son exécution, sans l'importer :
        // dans des fichiers séparés, il s'exécutait parfois avant Leaflet (fichiers servis par le
        // cache, fichier principal encore en attente de ses `await import`) → « L is not defined »,
        // navigation abandonnée sans message et page blanche au rechargement d'un album.
        // Les modules « proxy » du plugin commonjs (?commonjs-…), qui exécutent réellement le code,
        // vont dans ce fichier aussi. Les utilitaires commonjs partagés restent dans leur propre
        // fichier, sinon tout module commonjs (vuedraggable…) entraînerait le chargement de Leaflet.
        manualChunks(id) {
          if (id.includes('commonjsHelpers')) return 'commonjsHelpers'
          if (/[\\/]node_modules[\\/]leaflet(\.markercluster)?[\\/]/.test(id) && !/\.css($|\?)/.test(id)) return 'leaflet'
        }
      }
    }
  },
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
    // Composants Vuetify importés là où ils sont utilisés (après vue(), obligatoire). Le plugin lit les
    // balises des templates : un composant passé à <component :is> doit être importé à la main.
    vuetify(),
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
