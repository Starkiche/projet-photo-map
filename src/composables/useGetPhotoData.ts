import { parse } from 'exifr'

import { useRequest } from '@/composables/utils/useRequest'
import useToast from '@/composables/utils/useToast'

export interface IPhotoInfo {
  title: string
  lat: number | null
  lng: number | null
  thumb: string
  full: string
  format: string // exemple : "1:1" ou "4:3"
}

export function useGetPhotoData() {
  const toast = useToast()

  const runServices = async (file: File, baseUrl: string = '/photos'): Promise<IPhotoInfo> => {
    try {
      const result = await parse(file, { gps: true })

      // Récupération des coordonnées GPS si disponibles
      let lat: number | null = null
      let lng: number | null = null
      if (result.latitude && result.longitude) {
        lat = result.latitude
        lng = result.longitude
      }

      // Calcul du format (ratio largeur / hauteur)
      let format = '1:1'
      if (result.ImageWidth && result.ImageHeight) {
        const ratio = result.ImageWidth / result.ImageHeight
        format = ratio.toFixed(2) // renvoie "1.33", "1.00" etc.
      }

      const fileName = file.name

      return {
        title: fileName,
        lat,
        lng,
        thumb: `${baseUrl}/${fileName}`,
        full: `${baseUrl}/${fileName}`,
        format
      }
    } catch (error) {
      if (error instanceof Error) {
        toast.displayError(error)
      }
      throw error
    }
  }

  return useRequest<IPhotoInfo>({
    runServices
  })
}
