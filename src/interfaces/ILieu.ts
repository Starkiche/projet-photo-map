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
  religion?: string
  systemePolitique?: string
}

export interface ILieu {
  id: number
  nom: string
  nomNormalise: string
  latitude: number
  longitude: number
  stats: ILieuStats
  histoire?: string
  culture?: string
  interetsAVisiter?: string
}
