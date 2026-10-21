// Original d'une photo retouchée (colonne photos."originalPhoto", cf. routes/photoEdit.ts) : le
// fichier tel qu'il était avant la première retouche, conservé pour « Rétablir l'original ».

export interface OriginalPhoto {
  key: string
  url: string
  width: number
  height: number
}

export const parseOriginal = (value: string | null | undefined): OriginalPhoto | null => {
  if (!value) return null
  try {
    const parsed = JSON.parse(value) as OriginalPhoto
    return parsed?.key && parsed?.url ? parsed : null
  } catch {
    return null
  }
}

// Clé R2 de l'original, ou null : à supprimer avec la photo (suppression d'une photo, d'un album,
// d'un compte, d'un membre d'album partagé).
export const originalKeyOf = (value: string | null | undefined): string | null => parseOriginal(value)?.key ?? null

// Même clé, lue directement en SQL.
export const ORIGINAL_KEY_SQL = `("originalPhoto"::json->>'key')`
