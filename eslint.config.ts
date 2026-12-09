import { globalIgnores } from 'eslint/config'
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import pluginVue from 'eslint-plugin-vue'
import pluginVitest from '@vitest/eslint-plugin'
import pluginOxlint from 'eslint-plugin-oxlint'
import pluginVueA11y from 'eslint-plugin-vuejs-accessibility'
import skipFormatting from 'eslint-config-prettier/flat'

// To allow more languages other than `ts` in `.vue` files, uncomment the following lines:
// import { configureVueProject } from '@vue/eslint-config-typescript'
// configureVueProject({ scriptLangs: ['ts', 'tsx'] })
// More info at https://github.com/vuejs/eslint-config-typescript/#advanced-setup

export default defineConfigWithVueTs(
  {
    name: 'app/files-to-lint',
    files: ['**/*.{vue,ts,mts,tsx}']
  },

  globalIgnores(['**/dist/**', '**/dist-ssr/**', '**/coverage/**']),

  ...pluginVue.configs['flat/essential'],
  vueTsConfigs.recommended,

  // Accessibilité des templates (cf. docs/spec/accessibilite.md)
  ...pluginVueA11y.configs['flat/recommended'],
  {
    rules: {
      // Focus posé dans le 1er champ d'une fenêtre qui s'ouvre : voulu, et utile au clavier.
      'vuejs-accessibility/no-autofocus': 'off',
      // Vidéos envoyées par les utilisateurs : pas de sous-titres à leur associer.
      'vuejs-accessibility/media-has-caption': 'off',
      // Champ placé dans son <label> (sans id) : valide.
      'vuejs-accessibility/label-has-for': ['error', { required: { some: ['nesting', 'id'] }, controlComponents: ['v-switch', 'v-checkbox'] }],
      // `role` est aussi le nom d'une prop de composant (AdminProviderCard) : ne contrôler que le HTML.
      'vuejs-accessibility/aria-role': ['error', { ignoreNonDOM: true }]
    }
  },

  {
    ...pluginVitest.configs.recommended,
    files: ['src/**/__tests__/*']
  },

  ...pluginOxlint.configs['flat/recommended'],

  {
    rules: {
      curly: ['error', 'all']
    }
  },

  skipFormatting
)
