import axios from 'axios'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

export type TutorialVariant = 'pc' | 'mobile'

// La variante "pc" n'a pas de segment d'URL dédié (comportement historique, clé `tutorial_<pageKey>`
// côté backend) — seule "mobile" ajoute `/mobile` à l'URL.
const variantSegment = (variant: TutorialVariant) => (variant === 'mobile' ? '/mobile' : '')

export const tutorialsService = {
  // `raw`: pour l'éditeur admin — désactive le repli serveur vers le contenu PC quand le contenu
  // mobile est vide, pour que l'admin voie bien un champ vide (pas le contenu PC pré-rempli).
  async getTutorial(pageKey: string, variant: TutorialVariant = 'pc', raw = false): Promise<{ content: string }> {
    const { data } = await axios.get<{ content: string }>(
      `${API_URL}/settings/tutorial/${encodeURIComponent(pageKey)}${variantSegment(variant)}`,
      raw ? { params: { raw: '1' } } : undefined
    )
    return data
  },

  async putTutorial(pageKey: string, content: string, variant: TutorialVariant = 'pc'): Promise<void> {
    await axios.put(`${API_URL}/admin/tutorial/${encodeURIComponent(pageKey)}${variantSegment(variant)}`, { content })
  },

  async uploadTutorialImage(pageKey: string, file: File): Promise<{ url: string }> {
    const formData = new FormData()
    formData.append('image', file)
    const { data } = await axios.post<{ url: string }>(`${API_URL}/admin/tutorial/${encodeURIComponent(pageKey)}/image`, formData)
    return data
  }
}
