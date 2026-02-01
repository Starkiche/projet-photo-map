import type { IConnexionAIMXResponse } from '@/api/middleware/authentification/interfaces/IConnexionAIMX'
import type { IAffichageDesInformationsDUnGroupeSansLesInfosDuNiveauActionResponse } from '@/api/middleware/groupe/interfaces/IAffichageDesInformationsDUnGroupeSansLesInfosDuNiveauAction'
import type { IRecupertionDesInformationsComplementairesDeLUtilisateurResponse } from '@/api/middleware/utilisateur-imx/interfaces/IRecupertionDesInformationsComplementairesDeLUtilisateur'
import { isObjectEmpty } from '@/helpers/Object.helper'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

export const useAuthStore = defineStore('authStore', () => {
  const authTokens = ref<IConnexionAIMXResponse | null>()
  const additionalData = ref<IRecupertionDesInformationsComplementairesDeLUtilisateurResponse | null>()
  const partnerCaseData = ref<IRecupertionDesInformationsComplementairesDeLUtilisateurResponse['partnerCases'] | null>()
  const authorizations = ref<IAffichageDesInformationsDUnGroupeSansLesInfosDuNiveauActionResponse | null>()

  const init = () => {
    const sessionStorageAuthTokens = sessionStorage.getItem('sessionStorageAuthTokens')
    if (sessionStorageAuthTokens) {
      const strgTokens: IConnexionAIMXResponse = JSON.parse(sessionStorageAuthTokens)
      setAuthToken(strgTokens)
    }

    const sessionStorageAdditionalData = sessionStorage.getItem('sessionStorageAdditionalData')
    if (sessionStorageAdditionalData) {
      const strgAdditionalData: IRecupertionDesInformationsComplementairesDeLUtilisateurResponse =
        JSON.parse(sessionStorageAdditionalData)
      setAdditionalData(strgAdditionalData)
    }

    const sessionStorageAdditionalDataPartnerCases = sessionStorage.getItem('sessionStorageAdditionalDataPartnerCases')
    if (sessionStorageAdditionalDataPartnerCases) {
      const strgPartnerCaseData: IRecupertionDesInformationsComplementairesDeLUtilisateurResponse['partnerCases'] =
        JSON.parse(sessionStorageAdditionalDataPartnerCases)
      setAdditionalDataPartnerCases(strgPartnerCaseData)
    }

    const sessionStorageAuthorizations = sessionStorage.getItem('sessionStorageAuthorizations')
    if (sessionStorageAuthorizations) {
      const strgAuthorizations: IAffichageDesInformationsDUnGroupeSansLesInfosDuNiveauActionResponse =
        JSON.parse(sessionStorageAuthorizations)
      setAuthorizations(strgAuthorizations)
    }
  }

  const isAuthenticated = computed<boolean>(() => {
    return (
      !!authTokens.value?.token &&
      !isObjectEmpty(additionalData.value || {}) &&
      !isObjectEmpty(partnerCaseData.value || {}) &&
      !isObjectEmpty(authorizations.value || {})
    )
  })

  const jwtDecode = (t: string) => {
    const [headerPart = '', payloadPart = ''] = t.split('.')
    const token = {
      raw: t,
      header: JSON.parse(window.atob(headerPart)),
      payload: JSON.parse(window.atob(payloadPart))
    }
    return token
  }

  const isJwtValid = () => {
    const today = new Date()
    const token = authTokens.value?.token
    if (!token) {
      return false
    }
    const exp = new Date(jwtDecode(token)?.payload?.exp * 1000)
    return today < exp
  }

  const setAuthToken = async (_tokens: IConnexionAIMXResponse): Promise<void> => {
    authTokens.value = _tokens
    sessionStorage.setItem('sessionStorageAuthTokens', JSON.stringify(_tokens))
  }

  const setAdditionalData = async (
    _additionalData: IRecupertionDesInformationsComplementairesDeLUtilisateurResponse
  ) => {
    additionalData.value = _additionalData
    sessionStorage.setItem('sessionStorageAdditionalData', JSON.stringify(_additionalData))
  }

  const setAdditionalDataPartnerCases = async (
    _partnerCaseData: IRecupertionDesInformationsComplementairesDeLUtilisateurResponse['partnerCases']
  ) => {
    partnerCaseData.value = _partnerCaseData
    sessionStorage.setItem('sessionStorageAdditionalDataPartnerCases', JSON.stringify(_partnerCaseData))
  }

  const setAuthorizations = async (
    _authorizations: IAffichageDesInformationsDUnGroupeSansLesInfosDuNiveauActionResponse
  ) => {
    authorizations.value = _authorizations
    sessionStorage.setItem('sessionStorageAuthorizations', JSON.stringify(_authorizations))
  }

  const permissionToStringArray = (
    data: IAffichageDesInformationsDUnGroupeSansLesInfosDuNiveauActionResponse
  ): string[] => {
    return data.section
      .map((section: IAffichageDesInformationsDUnGroupeSansLesInfosDuNiveauActionResponse['section'][number]) =>
        section?.sousSection?.map(
          (
            subSection: IAffichageDesInformationsDUnGroupeSansLesInfosDuNiveauActionResponse['section'][number]['sousSection'][number]
          ) => (subSection?.actif ? subSection?.libelle : '')
        )
      )
      .flat()
  }

  const permissions = computed((): string[] => {
    return authorizations.value ? permissionToStringArray(authorizations.value) : []
  })

  const isUserAProspect = computed((): boolean => {
    const infoPartner = partnerCaseData.value
    if (!infoPartner || infoPartner.length <= 0) {
      return false
    }

    if (infoPartner[0]?.status === 'P') {
      return true
    }

    return false
  })

  const clearAuth = async (): Promise<void> => {
    authTokens.value = null
    additionalData.value = null
    partnerCaseData.value = null
    authorizations.value = null
    sessionStorage.removeItem('sessionStorageAuthTokens')
    sessionStorage.removeItem('sessionStorageAdditionalData')
    sessionStorage.removeItem('sessionStorageAdditionalDataPartnerCases')
    sessionStorage.removeItem('sessionStorageAuthorizations')
    sessionStorage.clear()
    localStorage.clear()
  }

  init()

  return {
    authTokens,
    authorizations,
    additionalData,
    partnerCaseData,
    permissions,
    isUserAProspect,
    isAuthenticated,
    setAuthToken,
    setAdditionalData,
    setAdditionalDataPartnerCases,
    setAuthorizations,
    clearAuth,
    isJwtValid
  }
})
