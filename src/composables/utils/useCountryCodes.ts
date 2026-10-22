import { buildCountryCodeLookup } from '@/helpers/Flag.helper'
import { getAllPays } from '@/services/paysService'
import { ref } from 'vue'

// Codes ISO des pays par nom (« Portugal » → « PT »), chargés une seule fois pour toute l'appli
// (cartes d'album : drapeau du timbre de la carte postale).
// Correspondance tolérante (accents, tirets) + nations du Royaume-Uni, cf. Flag.helper.ts.
const lookup = ref<(name?: string) => string | undefined>(() => undefined)
let loading: Promise<void> | null = null

export const useCountryCodes = () => {
  if (!loading) {
    loading = getAllPays()
      .then((pays) => {
        lookup.value = buildCountryCodeLookup(pays)
      })
      .catch(() => {
        loading = null
      })
  }
  const codeOf = (countryName?: string) => lookup.value(countryName)
  return { codeOf }
}
