import { mdiAccount } from '@mdi/js'
import { fr } from 'date-fns/locale'
import { createVuetify, type ThemeDefinition } from 'vuetify'
import * as components from 'vuetify/components'
import { VBtn } from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { aliases, mdi } from 'vuetify/iconsets/mdi-svg'
import { en } from 'vuetify/locale'
import { PALETTE } from '@/assets/styles/palette'
import { BREAKPOINTS } from '@/assets/styles/designTokens'
import 'vuetify/styles'

// Opacités utilisées par Vuetify (texte secondaire, désactivé, survol, bordures…) : sur l'échelle
// unique (--pm-alpha-…, tokens.scss), au pas le plus proche de ses valeurs par défaut.
const OPACITY_VARIABLES = {
  'border-opacity': 'var(--pm-alpha-12)',
  'medium-emphasis-opacity': 'var(--pm-alpha-60)',
  'idle-opacity': 'var(--pm-alpha-4)',
  'hover-opacity': 'var(--pm-alpha-4)',
  'focus-opacity': 'var(--pm-alpha-12)',
  'selected-opacity': 'var(--pm-alpha-8)',
  'activated-opacity': 'var(--pm-alpha-12)',
  'pressed-opacity': 'var(--pm-alpha-12)',
  'dragged-opacity': 'var(--pm-alpha-8)'
}

const lightTheme: ThemeDefinition = {
  dark: false,
  variables: {
    ...OPACITY_VARIABLES,
    'high-emphasis-opacity': 'var(--pm-alpha-90)',
    'disabled-opacity': 'var(--pm-alpha-35)'
  },
  colors: {
    primary: '#44593a',
    // Texte lisible sur fond blanc (contraste ≥ 4,5:1, cf. docs/spec/accessibilite.md) : les couleurs
    // par défaut de Vuetify (#4CAF50, #FB8C00) n'y faisaient que 2,8 et 2,4:1. Le thème sombre garde
    // les siennes, déjà lisibles sur fond noir.
    success: PALETTE.pmGreen,
    warning: '#ad5c00',
    // Vert des textes et icônes (liens, libellés actifs…) ; primary reste celui des fonds (boutons).
    primaryText: '#44593a',

    red50: '#FAE6EA',
    red100: '#EFB2BF',
    red200: '#E78CA0',
    red300: '#DB5875',
    red400: '#D5385A',
    red500: '#CA0631',
    red600: '#B8052D',
    red700: '#8F0423',
    red800: '#6F031B',
    red900: '#550315',

    orange50: '#FFF4E6',
    orange100: '#FFDBB0',
    orange200: '#FFCA8A',
    orange300: '#FFB254',
    orange400: '#FFA333',
    orange500: '#FF8C00',
    orange600: '#E87F00',
    orange700: '#B56300',
    orange800: '#8C4D00',
    orange900: '#6B3B00',

    black50: '#E9E9E9',
    black100: '#B9B9B9',
    black200: '#989898',
    black300: '#686868',
    black400: '#4b4b4b',
    black500: '#1e1e1e',
    black600: '#1b1b1b',
    black700: '#151515',
    black800: '#111111',
    black900: '#0D0D0D',

    grey50: '#FDFDFD',
    grey100: '#F9F9F9',
    grey200: '#F7F7F7',
    grey300: '#F3F3F3',
    grey400: '#F1F1F1',
    grey500: '#EDEDED',
    grey600: '#D8D8D8',
    grey700: '#a8a8a8',
    grey800: '#828282',
    grey900: '#646464',

    green50: '#EEF5EA',
    green100: '#C9E1BF',
    green200: '#AFD29F',
    green300: '#8ABE74',
    green400: '#73B159',
    green500: '#509E2F',
    green600: '#49902B',
    green700: '#397021',
    green800: '#2C571A',
    green900: '#224214',

    yellow50: '#FFF9E7',
    yellow100: '#FFEBB5',
    yellow200: '#ffe291',
    yellow300: '#FED55E',
    yellow400: '#FECD3F',
    yellow500: '#FEC00F',
    yellow600: '#E7AF0E',
    yellow700: '#B4880B',
    yellow800: '#8C6A08',
    yellow900: '#6B5106',

    blue50: '#E6F1FA',
    blue100: '#B0D5F0',
    blue200: '#8AC0E9',
    blue300: '#54A3DF',
    blue400: '#3391D9',
    blue500: '#0076CF',
    blue600: '#006BBC',
    blue700: '#005493',
    blue800: '#004172',
    blue900: '#003257',

    white: '#FFFFFF',
    mainBg: '#ffffff',
    lightBorder: '#EDEDF0',
    darkBorder: '#CBD5E1',

    // Palette fixe (mêmes valeurs en clair et en sombre), cf. assets/styles/palette.ts
    ...PALETTE
  }
}

const darkTheme: ThemeDefinition = {
  dark: true,
  variables: {
    ...OPACITY_VARIABLES,
    'high-emphasis-opacity': 1,
    'medium-emphasis-opacity': 'var(--pm-alpha-75)',
    'disabled-opacity': 'var(--pm-alpha-50)',
    'idle-opacity': 'var(--pm-alpha-12)',
    'pressed-opacity': 'var(--pm-alpha-18)'
  },
  colors: {
    primary: '#44593a',
    // Vert des textes et icônes : #44593a ne fait que 2,1 à 2,5:1 sur les fonds sombres ; celui-ci
    // 7,4 à 9:1. Les fonds (boutons pleins, texte blanc dessus) gardent primary.
    primaryText: '#8ABE74',

    red50: '#550315',
    red100: '#6F031B',
    red200: '#8F0423',
    red300: '#B8052D',
    red400: '#CA0631',
    red500: '#D5385A',
    red600: '#DB5875',
    red700: '#E78CA0',
    red800: '#EFB2BF',
    red900: '#FAE6EA',

    orange50: '#6B3B00',
    orange100: '#8C4D00',
    orange200: '#B56300',
    orange300: '#E87F00',
    orange400: '#FF8C00',
    orange500: '#FFA333',
    orange600: '#FFB254',
    orange700: '#FFCA8A',
    orange800: '#FFDBB0',
    orange900: '#FFF4E6',

    black50: '#0D0D0D',
    black100: '#111111',
    black200: '#151515',
    black300: '#1b1b1b',
    black400: '#1e1e1e',
    black500: '#4b4b4b',
    black600: '#686868',
    black700: '#989898',
    black800: '#B9B9B9',
    black900: '#E9E9E9',

    grey50: '#646464',
    grey100: '#828282',
    grey200: '#a8a8a8',
    grey300: '#D8D8D8',
    grey400: '#EDEDED',
    grey500: '#F1F1F1',
    grey600: '#F3F3F3',
    grey700: '#F7F7F7',
    grey800: '#F9F9F9',
    grey900: '#FDFDFD',

    green50: '#224214',
    green100: '#2C571A',
    green200: '#397021',
    green300: '#49902B',
    green400: '#509E2F',
    green500: '#73B159',
    green600: '#8ABE74',
    green700: '#AFD29F',
    green800: '#C9E1BF',
    green900: '#EEF5EA',

    yellow50: '#6B5106',
    yellow100: '#8C6A08',
    yellow200: '#B4880B',
    yellow300: '#E7AF0E',
    yellow400: '#FEC00F',
    yellow500: '#FECD3F',
    yellow600: '#FED55E',
    yellow700: '#ffe291',
    yellow800: '#FFEBB5',
    yellow900: '#FFF9E7',

    blue50: '#003257',
    blue100: '#004172',
    blue200: '#005493',
    blue300: '#006BBC',
    blue400: '#0076CF',
    blue500: '#3391D9',
    blue600: '#54A3DF',
    blue700: '#8AC0E9',
    blue800: '#B0D5F0',
    blue900: '#E6F1FA',

    white: '#1a1a1a',
    mainBg: '#0d0d0d',
    lightBorder: '#3a3a3a',
    darkBorder: '#2a2a2a',

    // Palette fixe (mêmes valeurs en clair et en sombre), cf. assets/styles/palette.ts
    ...PALETTE
  }
}

export const vuetify = createVuetify({
  locale: {
    locale: 'fr',
    messages: { fr: en }
  },
  components,
  directives,
  icons: {
    defaultSet: 'mdi',
    aliases: {
      ...aliases,
      account: mdiAccount
    },
    sets: {
      mdi
    }
  },
  date: {
    locale: {
      fr: fr
    }
  },
  display: {
    mobileBreakpoint: 'sm',
    // Seuils de la charte (BREAKPOINTS, assets/styles/designTokens.ts) ; md (768 px) n'est plus utilisé.
    thresholds: {
      xs: 0,
      sm: BREAKPOINTS.mobile,
      md: 768,
      lg: BREAKPOINTS.desktop,
      xl: BREAKPOINTS.wide
    }
  },
  theme: {
    defaultTheme: localStorage.getItem('photomap-theme') === 'dark' ? 'darkTheme' : 'lightTheme',
    themes: {
      lightTheme,
      darkTheme
    }
  },
  aliases: {
    BaseBtnPrimary: VBtn,
    BaseBtnSecondary: VBtn,
    BaseBtnTertiary: VBtn,
    BaseBtnLink: VBtn,
    BaseBtnIcon: VBtn
  },
  defaults: {
    BaseBtnPrimary: {
      variant: 'flat',
      color: 'primary',
      class: ['base-btn-primary', 'pm-text-xs', 'font-weight-semiBold'],
      height: '2.25rem'
    },
    BaseBtnSecondary: {
      color: 'black500',
      variant: 'flat',
      disable: {
        style: {
          backgroundColor: 'green'
        }
      },
      style: {
        textDecoration: 'unset',
        textTransform: 'unset'
      },
      class: ['base-btn-secondary', 'pm-text-xs', 'font-weight-semiBold']
    },
    BaseBtnTertiary: {
      variant: 'outlined',
      style: {
        border: '1px rgb(var(--v-theme-lightBorder)) solid',
        textTransform: 'unset',
        borderRadius: 'var(--pm-radius-xs)',
        height: '2.25rem'
      },
      class: ['base-btn-tertiary', 'pm-text-xs', 'font-weight-semiBold']
    },
    BaseBtnLink: {
      variant: 'text',
      color: 'rgb(var(--v-theme-black500))',
      style: {
        maxHeight: '2.25rem'
      },
      class: ['base-btn-link', 'pm-text-xs', 'font-weight-semiBold']
    },
    BaseBtnIcon: {
      variant: 'text',
      color: 'rgb(var(--v-theme-black500))',
      class: ['base-btn-link']
    },
    VCard: {
      elevation: 0,
      style: {
        fontSize: 'var(--pm-text-xl)',
        fontWeight: '700',
        color: 'rgb(var(--v-theme-black900))'
      }
    },
    VCardTitle: {
      class: 'font-weight-bold d-flex justify-space-between align-center',
      style: {
        color: 'rgb(var(--v-theme-black900))',
        fontSize: 'var(--pm-text-xl)'
      }
    },
    VCardSubtitle: {
      class: 'font-weight-bold ma-2 pt-5',
      style: {
        fontWeight: '400',
        fontSize: 'var(--pm-text-xl)',
        letterSpacing: '0px !important'
      }
    },
    VCardActions: {
      style: {
        minHeight: 'unset',
        padding: 'unset'
      }
    },
    VExpansionPanelText: {
      style: {
        padding: '4px 0'
      }
    },
    VListItem: {
      style: {
        opacity: 1
      }
    },
    VListItemTitle: {
      style: {
        color: 'rgb(var(--v-theme-black900))',
        textWrap: 'wrap'
      }
    },
    VTextField: {
      variant: 'outlined',
      style: {
        marginBottom: '0.5rem ',
        bgColor: 'rgb(var(--v-theme-white))'
      },
      class: ['pm-text-xs']
    },
    VFileInput: {
      variant: 'plain',
      style: {
        cursor: 'pointer'
      }
    },
    VChip: {
      variant: 'outlined',
      style: {
        lineHeight: 'initial'
      }
    },
    VAlert: {
      variant: 'tonal',
      class: ['border', 'font-weight-semiBold']
    },
    VAutocomplete: {
      variant: 'outlined'
    },
    VCheckbox: {
      density: 'compact',
      color: 'red-500'
    },
    VSelect: {
      variant: 'outlined'
    },
    VTextarea: {
      variant: 'outlined'
    }
  }
})
