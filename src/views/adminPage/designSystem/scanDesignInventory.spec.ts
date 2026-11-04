import { describe, expect, it } from 'vitest'
import type { IDesignUsage } from './designInventory.types'
import { normalizeHex, scanDesignInventory, themeColorNames, toPx } from './scanDesignInventory'

const vue = `<template>
  <BaseBtnPrimary text="Ok" />
  <v-btn variant="outlined" color="primary">Annuler</v-btn>
  <v-btn icon :variant="v" @click="() => a > b"><v-icon :icon="x" size="18" /></v-btn>
  <button type="button" class="pill pill--on" @click="go">Go</button>
  <button>Nu</button>
  <span class="pm-text-xs font-weight-semiBold bg-primary">x</span>
  <span class="text-caption">ancienne</span>
</template>
<style scoped>
/* #123456 en commentaire : ignoré */
.pill {
  font-family: 'Fraunces Variable', Georgia, serif;
  font-size: 0.875rem;
  font-weight: bold;
  color: #FFF;
  background: rgba(0, 0, 0, 0.5);
  border-radius: 999px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  border: 1px solid rgb(var(--v-theme-primary));
}
.hand { font-family: var(--hand); font-size: 14px; border-radius: 12px; }
:root { --hand: 'Caveat', cursive; --pm-text-md: 0.875rem; }
.tok { font-size: var(--pm-text-md); }
@media (max-width: 600px) { .pill { font-size: clamp(1rem, 2vw, 2rem); } }
</style>`

describe('inventaire des styles', () => {
  const inventory = scanDesignInventory([{ path: 'views/A.vue', content: vue }], ['primary', 'red500'], 'now')
  const find = (list: IDesignUsage[], value: string) => list.find((entry) => entry.value === value)

  it('convertit tailles et couleurs', () => {
    expect(toPx('0.875rem')).toBe(14)
    expect(toPx('14px')).toBe(14)
    expect(toPx('1.2em')).toBeUndefined()
    expect(normalizeHex('#ABC')).toEqual({ color: '#aabbcc' })
    expect(normalizeHex('#000000ff')).toEqual({ color: '#000000', alpha: '1' })
  })

  it('compte polices, tailles et graisses', () => {
    expect(find(inventory.fonts, 'Fraunces Variable')?.count).toBe(1)
    expect(find(inventory.fonts, 'Caveat')?.count).toBe(1)
    expect(find(inventory.fontSizes, '14px')).toMatchObject({ count: 3, px: 14, details: { '0.875rem': 1, '14px': 1, 'var(--pm-text-md)': 1 } })
    expect(find(inventory.fontSizes, 'clamp(1rem, 2vw, 2rem)')?.count).toBe(1)
    expect(find(inventory.fontWeights, '700')?.count).toBe(1)
    expect(find(inventory.fontWeights, '600')?.details).toEqual({ 'classe font-weight-semiBold': 1 })
    expect(find(inventory.typographyClasses, 'pm-text-xs')?.count).toBe(1)
    expect(find(inventory.typographyClasses, 'text-caption')?.details).toEqual({ 'ancienne classe Vuetify': 1 })
    // var(--pm-text-xs) n'est pas une classe.
    expect(find(inventory.typographyClasses, 'pm-text-md')).toBeUndefined()
  })

  it('compte couleurs en dur (hors commentaires) et couleurs du thème', () => {
    expect(find(inventory.colors, '#123456')).toBeUndefined()
    expect(find(inventory.colors, '#ffffff')?.count).toBe(1)
    expect(find(inventory.colors, '#000000')).toMatchObject({ count: 2, details: { 'opacité 0.5': 1, 'opacité 0.1': 1 } })
    expect(find(inventory.themeColors, 'primary')?.count).toBe(3)
  })

  it('compte boutons, arrondis, ombres, icônes et points de rupture', () => {
    expect(find(inventory.buttons, 'v-btn')).toMatchObject({ count: 2, details: { outlined: 1, 'variante dynamique · rond (icon)': 1 } })
    expect(find(inventory.buttons, 'BaseBtnPrimary')?.count).toBe(1)
    expect(inventory.customButtons.map((entry) => entry.value).sort()).toEqual(['(sans classe)', '.pill'])
    expect(find(inventory.radii, 'pilule (≥ 99px)')?.count).toBe(1)
    expect(find(inventory.radii, '12px')?.px).toBe(12)
    expect(inventory.shadows).toHaveLength(1)
    expect(find(inventory.iconSizes, '18px')?.count).toBe(1)
    expect(find(inventory.breakpoints, 'max-width 600px')?.files).toEqual([{ file: 'views/A.vue', count: 1 }])
  })

  it('lit les couleurs du thème clair', () => {
    const names = themeColorNames(`const lightTheme = { colors: {\n    primary: '#44593a',\n    red50: '#FAE6EA'\n} }\nconst darkTheme = {\n    blue9: '#000000'\n}`)
    expect(names).toContain('red50')
    expect(names).toContain('surface')
    expect(names).not.toContain('blue9')
  })
})
