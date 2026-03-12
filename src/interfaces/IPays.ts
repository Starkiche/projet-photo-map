export interface IPaysStats {
  population?: string
  superficie?: string
  langue?: string
  systemePolitique?: string
  temperatureEteMax?: number
  temperatureEteMin?: number
  temperatureHiverMax?: number
  temperatureHiverMin?: number
  salaireMedian?: string
  smic?: string
  securiteSociale?: string
  retraite?: string
  droitsHumains?: string
  droitsDeLaPresse?: string
}

export interface IPays {
  id: number
  nom: string
  latitude: number
  longitude: number
  stats: IPaysStats
  histoire?: string
  culture?: string
  interetsAVisiter?: string
}
