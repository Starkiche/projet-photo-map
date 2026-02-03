export interface IVoyage {
  title: string
  picture: string
  resume: string
  country: string
  locations: string[]
  startDate: string
  endDate: string
  participants: string[]
  biomes?: string[]
}

export interface IVoyageFilter {
  country: string[]
  locations: string[]
  startDate: string
  endDate: string
  participants: string[]
  biome: string[]
}

export function useGetDataVoyages() {
  const cleanData = (dataVoyages: IVoyage[]): IVoyage[] => {
    return dataVoyages
  }

  const dataVoyages: IVoyage[] = [
    {
      title: 'Voyage à Marseille',
      picture: '/photos/2025-11-marseille/IMG_8737.jpg',
      resume: '3 jours en impro à Marseille, goûter à un dernier week-end estival',
      country: 'France',
      locations: ['Marseille'],
      startDate: '31-10-2025',
      endDate: '03-11-2025',
      participants: ['Nicolas', 'Angeline']
    },
    {
      title: 'Voyage au Maroc',
      picture: '/photos/2025-11-marseille/IMG_8737.jpg',
      resume: '8 jours de kiff à Marrakech et dans les dunes',
      country: 'Maroc',
      locations: ['Marrakech', 'Merzouga'],
      startDate: '10-12-2025',
      endDate: '17-12-2025',
      participants: ['Nicolas', 'Angeline', 'Mathieu', 'Leo', 'Guillaume', 'Sophie', 'Laurine']
    }
  ]

  return cleanData(dataVoyages)
}
