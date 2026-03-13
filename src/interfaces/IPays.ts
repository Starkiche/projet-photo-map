export interface IPaysStats {
  capitale?: string
  population?: string
  superficie?: string
  langue?: string
  systemePolitique?: string
  indiceDemocratique?: string
  salaireMedian?: string
  smic?: string
  securiteSociale?: string
  retraite?: string
  droitsHumains?: string
  droitsDeLaPresse?: string
  droitsFemmes?: string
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
