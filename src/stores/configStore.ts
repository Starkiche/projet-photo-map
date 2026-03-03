import { defineStore } from 'pinia'
import { ref } from 'vue'

export interface IConfig {
  version: string
  env: string
  baseUrlMiddlewareApi: string
  tmp_baseUrlImxApi: string
  tmp_imxApiKey: string
}

export const useConfigStore = defineStore('configStore', () => {
  const version = ref<string>()
  const env = ref<string>()
  const baseUrlMiddlewareApi = ref<string>()
  const tmp_baseUrlImxApi = ref<string>()
  const tmp_imxApiKey = ref<string>()

  const setConfig = (_config: IConfig) => {
    version.value = _config.version
    env.value = _config.env
    baseUrlMiddlewareApi.value = _config.baseUrlMiddlewareApi

    tmp_baseUrlImxApi.value = _config.tmp_baseUrlImxApi
    tmp_imxApiKey.value = _config.tmp_imxApiKey
  }

  return {
    version,
    env,
    baseUrlMiddlewareApi,
    tmp_baseUrlImxApi,
    tmp_imxApiKey,
    setConfig
  }
})
