import { getAllPays } from '@/services/paysService'
import { ref } from 'vue'

// Codes ISO des pays par nom (« Portugal » → « PT »), chargés une seule fois pour toute l'appli
// (cartes d'album : drapeau du timbre de la carte postale).
const codeByName = ref<Map<string, string>>(new Map())
let loading: Promise<void> | null = null

export const useCountryCodes = () => {
  if (!loading) {
    loading = getAllPays()
      .then((pays) => {
        codeByName.value = new Map(pays.map((p) => [p.nom, p.code]))
      })
      .catch(() => {
        loading = null
      })
  }
  const codeOf = (countryName?: string) => (countryName ? codeByName.value.get(countryName) : undefined)
  return { codeOf }
}
