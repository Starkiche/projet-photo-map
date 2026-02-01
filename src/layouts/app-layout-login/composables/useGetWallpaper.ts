import type { IGetWordPressData } from '@/api/wordpress/interfaces/IGetWordPressData'
import type { IGetWordpressImageResponse } from '@/api/wordpress/interfaces/IGetWordpressImageResponse'
import { getWordPressData, getWordPressImage } from '@/api/wordpress/wordPressService'
import { useRequest } from '@/composables/utils/useRequest'
import useToast from '@/composables/utils/useToast'

export interface IImageInfo {
  source_url: string
  alt_text: string
}

export function useGetWallpaper() {
  const mapFeaturedMediaUrl = (categoryData: IGetWordPressData[]) => {
    const featuredMediaUrl = categoryData[0]?._links['wp:featuredmedia'][0]?.href
    return featuredMediaUrl
  }

  const runServices = async (): Promise<IGetWordpressImageResponse[]> => {
    const toast = useToast()

    try {
      const categoryData = await getWordPressData('/posts-partner?posts?page=1&per_page=1&posts-partner-category=80')
      const featuredMediaUrl = mapFeaturedMediaUrl(categoryData)
      if (!featuredMediaUrl) {
        throw new Error('Featured media URL is undefined')
      }
      const imageData = await getWordPressImage(featuredMediaUrl)
      return imageData
    } catch (error: unknown) {
      if (error instanceof Error) {
        toast.displayError(error)
      }
      throw error
    }
  }

  return useRequest<IGetWordpressImageResponse[]>({
    runServices
  })
}
