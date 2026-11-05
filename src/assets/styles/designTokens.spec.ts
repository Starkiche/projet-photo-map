import { describe, expect, it } from 'vitest'
import { classifyShadow, mapRadiusValue, mapShadowValue, radiusToken } from './designTokens'

describe('arrondis → variables', () => {
  it('pas le plus proche, égalité vers le plus grand', () => {
    expect(radiusToken('4px')).toBe('var(--pm-radius-xs)')
    expect(radiusToken('6px')).toBe('var(--pm-radius-sm)')
    expect(radiusToken('10px')).toBe('var(--pm-radius-md)')
    expect(radiusToken('14px')).toBe('var(--pm-radius-lg)')
    expect(radiusToken('20px')).toBe('var(--pm-radius-xl)')
    expect(radiusToken('1rem')).toBe('var(--pm-radius-lg)')
    expect(radiusToken('9999px')).toBe('var(--pm-radius-pill)')
  })

  it('laisse les valeurs hors échelle', () => {
    expect(radiusToken('2px')).toBe('2px')
    expect(mapRadiusValue('50%')).toBeNull()
    expect(mapRadiusValue('0')).toBeNull()
    expect(mapRadiusValue('inherit')).toBeNull()
    expect(mapRadiusValue('1.2cqw')).toBeNull()
    expect(mapRadiusValue('var(--x)')).toBeNull()
  })

  it('convertit chaque longueur d’une valeur composée', () => {
    expect(mapRadiusValue('0 10px 10px 0')).toBe('0 var(--pm-radius-md) var(--pm-radius-md) 0')
    expect(mapRadiusValue('16px 16px 0 0 !important')).toBe('var(--pm-radius-lg) var(--pm-radius-lg) 0 0 !important')
  })
})

describe('ombres → 10 variables', () => {
  it('ombres portées noires', () => {
    expect(classifyShadow('0 1px 3px rgba(0, 0, 0, 0.12)')).toBe('sm')
    expect(classifyShadow('0 6px 24px rgba(0,0,0,0.06)')).toBe('md')
    expect(classifyShadow('0 12px 48px rgba(0, 0, 0, 0.45)')).toBe('lg')
    expect(classifyShadow('0 2px 10px rgba(0, 0, 0, 0.35)')).toBe('strong')
    expect(classifyShadow('0 18px 40px -18px rgba(0, 0, 0, 0.35)')).toBe('lg')
  })

  it('vers le haut, halo vert, proportionnelles', () => {
    expect(mapShadowValue('0 -4px 24px rgba(0, 0, 0, 0.15)')).toBe('var(--pm-shadow-up)')
    expect(mapShadowValue('0 -1px 0 rgba(var(--v-theme-primary), 0.35), 0 -6px 18px rgba(0, 0, 0, 0.12)')).toBe('var(--pm-shadow-up)')
    expect(mapShadowValue('0 4px 14px rgba(var(--v-theme-primary), 0.3)')).toBe('var(--pm-shadow-primary)')
    expect(mapShadowValue('0 4px 12px color-mix(in srgb, var(--accent) 40%, transparent)')).toBe('var(--pm-shadow-primary)')
    expect(mapShadowValue('0 1.2cqw 2.6cqw rgba(0, 0, 0, 0.2)')).toBe('var(--pm-shadow-cqw)')
    expect(mapShadowValue('0 2cqw 5cqw rgba(0, 0, 0, 0.22)')).toBe('var(--pm-shadow-cqw-float)')
  })

  it('contours', () => {
    expect(mapShadowValue('0 0 0 1px rgba(0, 0, 0, 0.08)')).toBe('var(--pm-ring)')
    expect(mapShadowValue('inset 0 0 0 1px rgba(var(--v-theme-success), 0.25)')).toBe('var(--pm-ring)')
    expect(mapShadowValue('0 0 0 3px rgba(var(--v-theme-primary), 0.18)')).toBe('var(--pm-ring-focus)')
    expect(mapShadowValue('0 0 0 1px rgba(0, 0, 0, 0.05), 0 2cqw 5cqw rgba(0, 0, 0, 0.14)')).toBe('var(--pm-ring), var(--pm-shadow-cqw-float)')
    // Déjà en partie converti
    expect(mapShadowValue('0 0 0 1px rgba(var(--v-theme-on-surface), 0.06), var(--pm-shadow-md)')).toBe('var(--pm-ring), var(--pm-shadow-md)')
    expect(mapShadowValue('var(--pm-ring), var(--pm-shadow-md)')).toBeNull()
  })

  it('élévations de Vuetify (contours laissés)', () => {
    const elevation =
      '0px 1px 2px 0px rgba(var(--v-shadow-color), var(--v-shadow-key-opacity, 0.3)), 0px 2px 6px 2px rgba(var(--v-shadow-color), var(--v-shadow-ambient-opacity, 0.15))'
    expect(mapShadowValue(elevation, { rings: false })).toBe('var(--pm-shadow-sm)')
    expect(mapShadowValue('0px 0px 0px 0px rgba(var(--v-shadow-color), var(--v-shadow-key-opacity, 0.2))', { rings: false })).toBeNull()
    expect(mapShadowValue('inset 0 0 0 2px rgba(var(--v-border-color), var(--v-border-opacity))', { rings: false })).toBeNull()
  })

  it('laisse les effets', () => {
    expect(mapShadowValue('0 0 0 9999px rgba(0, 0, 0, 0.6)')).toBeNull()
    expect(mapShadowValue('6px 0 0 #d9b75e, 11px 0 0 #bf973c')).toBeNull()
    expect(mapShadowValue('0 8px 0 0 rgb(var(--v-theme-surface))')).toBeNull()
    expect(mapShadowValue('inset 0 -1px 0 rgba(0,0,0,.1)')).toBeNull()
    expect(mapShadowValue('none')).toBeNull()
  })

  it('garde !important', () => {
    expect(mapShadowValue('0 1px 4px rgba(0,0,0,.12) !important')).toBe('var(--pm-shadow-sm) !important')
  })
})

describe('couche transparente', () => {
  it('ignorée', () => {
    expect(mapShadowValue('0 0 0 2.4cqw transparent, 0 0.6cqw 1.2cqw rgba(0, 0, 0, 0.25)')).toBe('var(--pm-shadow-cqw)')
  })
})

describe('tailles de texte de Vuetify', () => {
  it('ramenées à l’échelle entre 10,5 et 40 px', async () => {
    const { mapTextSizeValue, isVuetifySizingSelector } = await import('./designTokens')
    expect(mapTextSizeValue('0.875rem')).toBe('var(--pm-text-md)')
    expect(mapTextSizeValue('0.9375rem')).toBe('var(--pm-text-md)')
    expect(mapTextSizeValue('1.375rem')).toBe('var(--pm-text-2xl)')
    expect(mapTextSizeValue('0.625rem')).toBeNull()
    expect(mapTextSizeValue('3.5625rem')).toBeNull()
    expect(mapTextSizeValue('var(--v-btn-size)')).toBeNull()
    expect(isVuetifySizingSelector('.v-alert__prepend > .v-icon')).toBe(true)
    expect(isVuetifySizingSelector('.v-list-item-title')).toBe(false)
  })
})

describe('opacités', () => {
  it('ramenées à l’échelle de 10 pas', async () => {
    const { OPACITY_STEPS, mapOpacityValue, opacityStep } = await import('./designTokens')
    expect(opacityStep(0.06)).toBe(8)
    expect(opacityStep(0.1)).toBe(12)
    expect(opacityStep(0.55)).toBe(60)
    expect(opacityStep(0.85)).toBe(90)
    expect(opacityStep(0)).toBeNull()
    expect(opacityStep(1)).toBeNull()
    expect(mapOpacityValue('0.45 !important')).toBe('var(--pm-alpha-50) !important')
    expect(mapOpacityValue('var(--x)')).toBeNull()
    // Même échelle que tokens.scss.
    const { readFileSync } = await import('node:fs')
    const tokens = readFileSync(`${process.cwd()}/src/assets/styles/scss/tokens.scss`, 'utf8')
    expect([...tokens.matchAll(/--pm-alpha-(\d+):\s*([\d.]+);/g)].map((m) => [Number(m[1]), Number(m[2])])).toEqual(
      OPACITY_STEPS.map((step) => [step, step / 100])
    )
  })
})

describe('points de rupture', () => {
  it('ramenés aux 3 seuils', async () => {
    const { mapBreakpoint } = await import('./designTokens')
    expect(mapBreakpoint('max', 600)).toBe(559)
    expect(mapBreakpoint('max', 700)).toBe(559)
    expect(mapBreakpoint('min', 601)).toBe(560)
    expect(mapBreakpoint('max', 960)).toBe(1023)
    expect(mapBreakpoint('min', 1100)).toBe(1024)
    expect(mapBreakpoint('max', 1400)).toBe(1279)
    expect(mapBreakpoint('max', 1023)).toBeNull()
    expect(mapBreakpoint('max', 420)).toBeNull()
  })

  it('aucun @media hors échelle dans le code', async () => {
    const { readdirSync, readFileSync } = await import('node:fs')
    const root = `${process.cwd()}/src`
    const bad: string[] = []
    for (const entry of readdirSync(root, { recursive: true }) as string[]) {
      const rel = entry.replace(/\\/g, '/')
      if (!/\.(vue|scss|css)$/.test(rel) || rel.includes('designSystem')) continue
      for (const m of readFileSync(`${root}/${rel}`, 'utf8').matchAll(/\((max|min)-width:\s*(\d+)px\)/g)) {
        const px = Number(m[2])
        if (px > 520 && ![559, 560, 1023, 1024, 1279, 1280].includes(px)) bad.push(`${rel} ${m[0]}`)
      }
    }
    expect(bad).toEqual([])
  })
})
