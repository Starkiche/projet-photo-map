export enum VARIANT_CARD {
  FLAT = 'flat',
  TEXT = 'text',
  ELEVATED = 'elevated',
  TONAL = 'tonal',
  OUTLINED = 'outlined',
  PLAIN = 'plain'
}

export type IVariantCard =
  | VARIANT_CARD.FLAT
  | VARIANT_CARD.TEXT
  | VARIANT_CARD.ELEVATED
  | VARIANT_CARD.TONAL
  | VARIANT_CARD.OUTLINED
  | VARIANT_CARD.PLAIN
  | undefined

export enum VARIANT_EXPANSION_PANELS {
  DEFAULT = 'default',
  INSET = 'inset',
  ACCORDION = 'accordion',
  POPOUT = 'popout'
}

export type IVariantExpansionPanels =
  | VARIANT_EXPANSION_PANELS.DEFAULT
  | VARIANT_EXPANSION_PANELS.INSET
  | VARIANT_EXPANSION_PANELS.ACCORDION
  | VARIANT_EXPANSION_PANELS.POPOUT
  | undefined

export enum VARIANT_BTN {
  FLAT = 'flat',
  TEXT = 'text',
  ELEVATED = 'elevated',
  TONAL = 'tonal',
  OUTLINED = 'outlined',
  PLAIN = 'plain'
}

export enum VARIANT_CHIP {
  TEXT = 'text',
  FLAT = 'flat',
  ELEVATED = 'elevated',
  TONAL = 'tonal',
  OUTLINED = 'outlined',
  PLAIN = 'plain'
}

export type IVariantBtn =
  | VARIANT_BTN.FLAT
  | VARIANT_BTN.TEXT
  | VARIANT_BTN.TONAL
  | VARIANT_BTN.OUTLINED
  | VARIANT_BTN.ELEVATED
  | VARIANT_BTN.PLAIN

export type IVariantChip =
  | VARIANT_CHIP.TEXT
  | VARIANT_CHIP.FLAT
  | VARIANT_CHIP.ELEVATED
  | VARIANT_CHIP.TONAL
  | VARIANT_CHIP.OUTLINED
  | VARIANT_CHIP.PLAIN
  | undefined
