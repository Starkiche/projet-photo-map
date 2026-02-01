import { i18n } from '@/plugins/i18n'

export const formatAmount = (n: number): string => {
  const formatter = new Intl.NumberFormat('fr-FR', {
    useGrouping: true,
    minimumFractionDigits: n % 1 ? 2 : 0,
    maximumFractionDigits: n % 1 ? 2 : 0
  }).format(n)

  return formatter
}

export const formattedEuroAmount = (amount: string | number): string => {
  const formattedAmount = amount

  if (formattedAmount) {
    const amount = i18n.global
      .n(Number(formattedAmount), {
        style: 'currency',
        currency: 'EUR'
      })
      .replace(/,00/g, '')

    return `${amount}`
  }
  return ''
}
