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
  country: string
  locations: string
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
      participants: ['Martin', 'Nicolas', 'Angeline']
    },
    {
      title: 'Voyage au Maroc',
      picture: '/photos/2025-11-marseille/IMG_8737.jpg',
      resume: '8 jours de kiff à Marrakech et dans les dunes',
      country: 'Maroc',
      locations: ['Marrakech', 'Merzouga'],
      startDate: '10-12-2025',
      endDate: '17-12-2025',
      participants: ['Martin', 'Nicolas', 'Angeline', 'Mathieu', 'Leo', 'Guillaume', 'Sophie', 'Laurine']
    },
    {
      title: 'Voyage à Turin',
      picture: '/photos/2025-12-turin/IMG_8928.JPG',
      resume: 'Anniversaire de la daronne en Italie',
      country: 'Italie',
      locations: ['Turin'],
      startDate: '05-12-2025',
      endDate: '07-12-2025',
      participants: ['Martin', 'Louise', 'Laurent', 'Nathalie']
    },
    {
      title: 'Voyage à Besançon',
      picture: '/photos/2025-11-marseille/IMG_8737.jpg',
      resume: 'Week-end plaisir en amoureux',
      country: 'France',
      locations: ['Besançon'],
      startDate: '14-11-2025',
      endDate: '16-11-2025',
      participants: ['Martin', 'Louise']
    },
    {
      title: 'Voyage à Turin',
      picture: '/photos/2025-11-marseille/IMG_8737.jpg',
      resume: 'Anniversaire de Martin',
      country: 'Italie',
      locations: ['Turin'],
      startDate: '20-09-2025',
      endDate: '21-09-2025',
      participants: ['Martin', 'Louise']
    },
    {
      title: 'Une semaine au Levant',
      picture: '/photos/2025-11-marseille/IMG_8737.jpg',
      resume: "Une semaine de télétravail sur l'île du Levant pour profter de l'été",
      country: 'France',
      locations: ['Île du Levant'],
      startDate: '09-08-2025',
      endDate: '16-08-2025',
      participants: ['Martin', 'Antonin', 'Clementine', 'Rémi']
    }
  ]

  return cleanData(dataVoyages)
}
