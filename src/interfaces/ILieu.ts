export interface ILieuStats {
  population?: string
  superficie?: string
  ageMedian?: string
  plusHautSommet?: string
  climat?: string
  temperatureEteMax?: number
  temperatureEteMin?: number
  temperatureHiverMax?: number
  temperatureHiverMin?: number
  langue?: string
  religions?: { nom: string; pourcentage: number }[]
  systemePolitique?: string
}

export interface ILieu {
  id: number
  nom: string
  nomNormalise: string
  latitude: number
  longitude: number
  pays?: string
  stats: ILieuStats
  titreAffiche?: string
  photo?: string
  additionalPics?: string[]
  linkedVoyagePhotos?: string[]
  histoire?: string
  culture?: string
  interetsAVisiter?: string
}
