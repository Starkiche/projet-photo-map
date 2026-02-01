import { functionalitiesConfig, type IGetConfigFunctionalitiesResponse } from '@/assets/config/functionalitiesConfig'
import { defineStore } from 'pinia'
import { ref } from 'vue'

export interface IConfig {
  version: string
  env: string
  baseUrlMiddlewareApi: string
  crispId: string
  crispUrl: string
  docusignSrc: string
  docusignEnvironment: string
  docusignAccountId: string
  docusignClickwrapId: string
  idGroupAgree: string
  matomoId: string
  matomoUrl: string
  mixDataUrl: string
  animationUrl: string
  signatureUrl: string
  wordPressUrl: string
  tmp_baseUrlImxApi: string
  tmp_imxApiKey: string
}

export const useConfigStore = defineStore('configStore', () => {
  const version = ref<string>()
  const env = ref<string>()
  const baseUrlMiddlewareApi = ref<string>()
  const crispId = ref<string>()
  const crispUrl = ref<string>()
  const docusignSrc = ref<string>()
  const docusignEnvironment = ref<string>()
  const docusignAccountId = ref<string>()
  const docusignClickwrapId = ref<string>()
  const idGroupAgree = ref<string>()
  const matomoId = ref<string>()
  const matomoUrl = ref<string>()
  const mixDataUrl = ref<string>()
  const animationUrl = ref<string>()
  const signatureUrl = ref<string>()
  const wordPressUrl = ref<string>()
  const tmp_baseUrlImxApi = ref<string>()
  const tmp_imxApiKey = ref<string>()

  const configFunctionalities = ref<IGetConfigFunctionalitiesResponse>(functionalitiesConfig)

  const setConfig = (_config: IConfig) => {
    version.value = _config.version
    env.value = _config.env
    baseUrlMiddlewareApi.value = _config.baseUrlMiddlewareApi
    crispId.value = _config.crispId
    crispUrl.value = _config.crispUrl
    docusignSrc.value = _config.docusignSrc
    docusignEnvironment.value = _config.docusignEnvironment
    docusignAccountId.value = _config.docusignAccountId
    docusignClickwrapId.value = _config.docusignClickwrapId
    idGroupAgree.value = _config.idGroupAgree
    matomoId.value = _config.matomoId
    matomoUrl.value = _config.matomoUrl
    mixDataUrl.value = _config.mixDataUrl
    animationUrl.value = _config.animationUrl
    signatureUrl.value = _config.signatureUrl
    wordPressUrl.value = _config.wordPressUrl
    tmp_baseUrlImxApi.value = _config.tmp_baseUrlImxApi
    tmp_imxApiKey.value = _config.tmp_imxApiKey
  }

  return {
    version,
    env,
    baseUrlMiddlewareApi,
    crispId,
    crispUrl,
    docusignSrc,
    docusignEnvironment,
    docusignAccountId,
    docusignClickwrapId,
    idGroupAgree,
    matomoId,
    matomoUrl,
    mixDataUrl,
    animationUrl,
    signatureUrl,
    wordPressUrl,
    tmp_baseUrlImxApi,
    tmp_imxApiKey,
    setConfig,
    configFunctionalities
  }
})
