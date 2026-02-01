export const getMinDate = (): Date => {
  const date = new Date()
  return new Date(date.getFullYear() - 150, date.getMonth(), date.getDate())
}

export const getMaxDate = (): Date => {
  const date = new Date()
  return new Date(date.getFullYear() - 18, date.getMonth(), date.getDate())
}
