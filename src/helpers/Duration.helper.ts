export enum PERIODICITY {
  SEMESTER = 'S',
  TRIMESTER = 'T',
  YEARLY = 'A',
  MONTHLY = 'M'
}

type IGetAdaptDurationToPeriodicity = {
  durationFrom: number
  formerDuration: { value: number; unit: string }
  periodicityTo: string
  formerPeriodicity: string
  durationMinFrom: number
  durationMaxFrom: number
  labelDurationFrom: string
  dataPricingTemplateByPartnerValue?: {
    durationFrom?: number
    durationTo?: number
  }
}

type AdaptedDuration = {
  newDurationMin: number
  newDurationMax: number
  newDuration: number
  durationLabelPeriodicity: string
}

export const adaptDurationToPeriodicity = ({
  durationFrom,
  formerDuration,
  periodicityTo,
  formerPeriodicity,
  durationMinFrom,
  durationMaxFrom,
  labelDurationFrom,
  dataPricingTemplateByPartnerValue
}: IGetAdaptDurationToPeriodicity): AdaptedDuration => {
  const periodicityFrom = getPeriodicityFromDurationLabel(labelDurationFrom)

  let newDurationMin = 0
  let newDurationMax = 0
  let newDuration = 0
  let durationLabelPeriodicity = ''

  newDurationMin =
    periodicityTo === PERIODICITY.MONTHLY
      ? (dataPricingTemplateByPartnerValue?.durationFrom ?? 0)
      : getDuration(durationMinFrom, periodicityTo, periodicityFrom, durationMinFrom)
  newDurationMax =
    periodicityTo === PERIODICITY.MONTHLY
      ? (dataPricingTemplateByPartnerValue?.durationTo ?? 0)
      : getDuration(durationMaxFrom, periodicityTo, periodicityFrom, durationMinFrom)
  newDuration = getDuration(durationFrom, periodicityTo, periodicityFrom, newDurationMin)

  if (periodicityTo === formerPeriodicity && formerDuration.unit === formerPeriodicity) {
    newDuration = formerDuration.value
  }

  if (newDuration < newDurationMin) {
    newDuration = newDurationMin
  }
  if (newDuration > newDurationMax) {
    newDuration = newDurationMax
  }

  durationLabelPeriodicity = getDurationLabelPeriodicityFromPeriodicityValue(periodicityTo)

  return { newDurationMin, newDurationMax, newDuration, durationLabelPeriodicity }
}

export const periodsInMonth = (periodicity: string) => {
  switch (periodicity) {
    case 'A':
      return 12
    case 'S':
      return 6
    case 'T':
      return 3
    default:
      return 1
  }
}

export const getDuration = (
  value: number,
  periodicityTo: string,
  periodicityFrom: string,
  durationMin: number
): number => {
  const valueInMonths = value * periodsInMonth(periodicityFrom)
  const result = valueInMonths / periodsInMonth(periodicityTo)

  if (value === durationMin) {
    return Math.ceil(result)
  }

  const decimalPart = result - Math.floor(result)

  if (decimalPart < 0.5) {
    return Math.floor(result)
  } else {
    return Math.ceil(result)
  }
}

export const getPriodicityLabelFromValue = (periodicityLabel: string): string => {
  switch (periodicityLabel) {
    case PERIODICITY.YEARLY:
      return 'ANNUELLE'
    case PERIODICITY.SEMESTER:
      return 'SEMESTRIELLE'
    case PERIODICITY.TRIMESTER:
      return 'TRIMESTRIELLE'
    default:
      return 'MENSUELLE'
  }
}

export const getPeriodicityFromDurationLabel = (durationLabel: string): PERIODICITY => {
  if (durationLabel.includes('années')) {
    return PERIODICITY.YEARLY
  }
  if (durationLabel.includes('semestres')) {
    return PERIODICITY.SEMESTER
  }
  if (durationLabel.includes('trimestres')) {
    return PERIODICITY.TRIMESTER
  }
  return PERIODICITY.MONTHLY
}

export const getDurationLabelPeriodicityFromPeriodicityValue = (periodicityValue: string): string => {
  switch (periodicityValue) {
    case PERIODICITY.YEARLY:
      return 'années'
    case PERIODICITY.SEMESTER:
      return 'semestres'
    case PERIODICITY.TRIMESTER:
      return 'trimestres'
    default:
      return 'mois'
  }
}
