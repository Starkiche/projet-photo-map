import useToast from './utils/useToast'
import {
  uploadPhotosAndGenerateDataPhotosJson,
  addVoyageToDataVoyages,
  modifyVoyageInDataVoyages
} from '@/services/voyageService'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import type { IVoyageCreateForm } from '@/views/voyagesPage/interfaces/IVoyageCreateForm'

export const useCreateVoyage = () => {
  const toast = useToast()

  // const getImageDimensions = (file: File): Promise<{ width: number; height: number }> => {
  //   return new Promise((resolve, reject) => {
  //     const reader = new FileReader()
  //     reader.onload = (e) => {
  //       const img = new Image()
  //       img.onload = () => {
  //         resolve({ width: img.width, height: img.height })
  //       }
  //       img.onerror = reject
  //       img.src = e.target?.result as string
  //     }
  //     reader.onerror = reject
  //     reader.readAsDataURL(file)
  //   })
  // }

  // const extractDateFromFilename = (filename: string): string | null => {
  //   const match = filename.match(/(\d{4})(\d{2})(\d{2})/)
  //   if (!match) return null
  //   const [, year, month, day] = match
  //   return `${day}-${month}-${year}`
  // }

  // const getFileSizeInMB = (file: File): number => {
  //   return Math.round((file.size / 1024 / 1024) * 100) / 100
  // }
  // const extractExifData = (file: File): Promise<{ latitude: number; longitude: number }> => {
  //   return new Promise((resolve) => {
  //     const reader = new FileReader()

  //     reader.onload = (event) => {
  //       try {
  //         const binary = event.target?.result as string
  //         const data = piexif.load(binary)

  //         let latitude = 0
  //         let longitude = 0

  //         // Extraire les coordonnées GPS depuis EXIF
  //         if (data.GPS) {
  //           // GPS Latitude
  //           if (piexif.TAGS.GPS.GPSLatitude.name in data.GPS) {
  //             const gpsLat = data.GPS[piexif.TAGS.GPS.GPSLatitude.tag]
  //             if (gpsLat) {
  //               latitude =
  //                 gpsLat[0][0] / gpsLat[0][1] +
  //                 gpsLat[1][0] / (gpsLat[1][1] * 60) +
  //                 gpsLat[2][0] / (gpsLat[2][1] * 3600)
  //               // Inverser si South
  //               if (piexif.TAGS.GPS.GPSLatitudeRef.name in data.GPS) {
  //                 const latRef = data.GPS[piexif.TAGS.GPS.GPSLatitudeRef.tag]
  //                 if (latRef && String.fromCharCode(latRef[0]) === 'S') {
  //                   latitude = -latitude
  //                 }
  //               }
  //             }
  //           }

  //           // GPS Longitude
  //           if (piexif.TAGS.GPS.GPSLongitude.name in data.GPS) {
  //             const gpsLon = data.GPS[piexif.TAGS.GPS.GPSLongitude.tag]
  //             if (gpsLon) {
  //               longitude =
  //                 gpsLon[0][0] / gpsLon[0][1] +
  //                 gpsLon[1][0] / (gpsLon[1][1] * 60) +
  //                 gpsLon[2][0] / (gpsLon[2][1] * 3600)
  //               // Inverser si West
  //               if (piexif.TAGS.GPS.GPSLongitudeRef.name in data.GPS) {
  //                 const lonRef = data.GPS[piexif.TAGS.GPS.GPSLongitudeRef.tag]
  //                 if (lonRef && String.fromCharCode(lonRef[0]) === 'W') {
  //                   longitude = -longitude
  //                 }
  //               }
  //             }
  //           }
  //         }

  //         resolve({ latitude, longitude })
  //       } catch (error) {
  //         console.warn('Could not extract GPS data from EXIF:', error)
  //         resolve({ latitude: 0, longitude: 0 })
  //       }
  //     }

  //     reader.onerror = () => {
  //       console.warn('Could not read file for EXIF extraction')
  //       resolve({ latitude: 0, longitude: 0 })
  //     }

  //     reader.readAsArrayBuffer(file)
  //   })
  // }

  // const generateDataPhotosFromCloudinary = (
  //   files: File[],
  //   uploadedPhotos: Array<{
  //     publicId: string
  //     url: string
  //     secureUrl: string
  //     width: number
  //     height: number
  //     size: number
  //     latitude: number
  //     longitude: number
  //   }>,
  //   exifDataMap: Map<string, { latitude: number; longitude: number }>
  // ): Promise<IPhoto[]> => {
  //   const photos: IPhoto[] = []

  //   uploadedPhotos.forEach((photo, index) => {
  //     const file = files[index]
  //     if (!file) return

  //     const isImage = file.type.startsWith('image/')
  //     const isVideo = file.type.startsWith('video/')

  //     if (!isImage && !isVideo) return

  //     const date = extractDateFromFilename(file.name) || new Date().toLocaleDateString('fr-FR')

  //     // Générer les URLs Cloudinary optimisées
  //     const cloudName = cloudinaryConfig.cloudName
  //     const thumbUrl = `https://res.cloudinary.com/${cloudName}/image/upload/w_367,h_550,c_fit,q_auto,f_auto/${photo.publicId}`
  //     const fullUrl = `https://res.cloudinary.com/${cloudName}/image/upload/q_auto,f_auto/${photo.publicId}`

  //     // Récupérer les coordonnées GPS extraites du fichier
  //     const exifData = exifDataMap.get(file.name) || { latitude: 0, longitude: 0 }

  //     const photoData: IPhoto = {
  //       id: index + 1,
  //       title: `${file.name.split('/').pop()} - Photo ${index + 1}`,
  //       thumb: thumbUrl,
  //       full: fullUrl,
  //       publicId: photo.publicId,
  //       type: isImage ? 'image' : 'video',
  //       latitude: exifData.latitude, // Utiliser les coordonnées GPS extraites du fichier
  //       longitude: exifData.longitude, // Utiliser les coordonnées GPS extraites du fichier
  //       size: photo.size / (1024 * 1024), // Convertir en MB
  //       date: date,
  //       isDisplayedOnHomePage: false,
  //       cameraModel: 'Canon EOS 70D', // À récupérer des métadonnées EXIF si possible
  //       largeurPX: photo.width,
  //       longueurPX: photo.height,
  //       isMain: index === 0 // La première photo est la photo principale
  //     }

  //     photos.push(photoData)
  //   })

  //   return photos
  // }

  const createVoyage = async (formData: IVoyageCreateForm) => {
    try {
      // 1. Créer le voyage d'abord
      console.log('💾 Création du voyage...')
      const voyageCreateData: IVoyage = {
        id: Math.floor(Math.random() * 100000),
        folder: formData.folder || '',
        type: formData.type || 'voyage',
        title: formData.title || '',
        picture: '',
        resume: formData.resume || '',
        country: formData.country || '',
        locations: formData.locations || [],
        startDate: formData.startDate || '',
        endDate: formData.endDate || '',
        participants: formData.participants || []
      }

      await addVoyageToDataVoyages(voyageCreateData)
      console.log('✅ Voyage créé!')

      // 2. Envoyer les fichiers bruts au backend
      console.log('📤 Traitement des photos au backend (EXIF + upload Cloudinary)...')
      const cloudinaryFormData = new FormData()
      cloudinaryFormData.append('folder', formData.folder || '')

      for (const photo of formData.photos) {
        cloudinaryFormData.append('photos', photo)
      }

      const photosResponse: Response = await uploadPhotosAndGenerateDataPhotosJson(cloudinaryFormData)
      if (!photosResponse.ok) {
        toast.displayError({ message: `Erreur traitement photos: ${photosResponse.statusText}` })
        throw new Error(`Erreur traitement photos: ${photosResponse.statusText}`)
      }

      const photosResult = await photosResponse.json()
      console.log('✅ Photos traitées:', photosResult)

      // 3. Mettre à jour la photo principale du voyage
      if (photosResult.photos && photosResult.photos.length > 0) {
        console.log('🖼️ Mise à jour photo principale du voyage...')
        const updatedVoyage: IVoyage = {
          ...voyageCreateData,
          picture: photosResult.photos[0].full // Première photo
        }
        await modifyVoyageInDataVoyages(updatedVoyage)
      }
      console.log('✅ Voyage créé avec succès!')
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error('❌ Erreur:', errorMessage)
      throw new Error(`Création voyage échouée: ${errorMessage}`)
    }
  }

  return { createVoyage }
}
