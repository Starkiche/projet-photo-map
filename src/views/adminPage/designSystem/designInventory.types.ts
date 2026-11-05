// Inventaire des styles de l'app (Admin › Charte graphique), calculé au build par le plugin Vite
// « design-inventory » (vite.config.ts) à partir des fichiers de src/ (cf. scanDesignInventory.ts).

// Un fichier où la valeur apparaît, et combien de fois.
export interface IDesignFileUsage {
  file: string
  count: number
}

// Une valeur (ex. « 14px », « #44593a », « BaseBtnPrimary ») : nombre total d'occurrences et fichiers.
export interface IDesignUsage {
  value: string
  count: number
  files: IDesignFileUsage[]
  // Précisions selon la famille : px d'une taille, opacités d'une couleur, variantes d'un bouton…
  details?: Record<string, number>
  // Taille en px (tailles de texte, arrondis), pour trier et comparer à l'échelle cible.
  px?: number
}

export interface IDesignInventory {
  generatedAt: string
  fileCount: number
  fonts: IDesignUsage[]
  fontSizes: IDesignUsage[]
  fontWeights: IDesignUsage[]
  typographyClasses: IDesignUsage[]
  // Couleurs écrites en dur (#hex, rgb()) ; details = opacités rencontrées.
  colors: IDesignUsage[]
  // Couleurs du thème Vuetify utilisées (rgb(var(--v-theme-x)), color="x", bg-x, text-x).
  themeColors: IDesignUsage[]
  // Composants bouton (BaseBtn*, v-btn) ; details = variantes (flat, outlined, text…).
  buttons: IDesignUsage[]
  // Boutons natifs <button> stylés à la main : par classe CSS.
  customButtons: IDesignUsage[]
  radii: IDesignUsage[]
  shadows: IDesignUsage[]
  iconSizes: IDesignUsage[]
  breakpoints: IDesignUsage[]
  // Opacités (couleur translucide ou propriété opacity) ; px = valeur en %.
  opacities: IDesignUsage[]
}
