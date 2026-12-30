const MAX_POSTGRES_INT = 2_147_483_647

// Liste d'identifiants d'un paramètre d'URL (`ids=12,45`) : entiers valides seulement, sans doublon.
export const parseIds = (list: string): number[] => [
  ...new Set(list.split(',').map(Number).filter((id) => Number.isInteger(id) && id > 0 && id <= MAX_POSTGRES_INT))
]
