import { getConfig } from '@/api/config/configService'
import { useRequest } from '@/composables/utils/useRequest'
import useToast from '@/composables/utils/useToast'
import { useConfigStore, type IConfig } from '@/stores/configStore'

export function useGetConfig() {
  const toast = useToast()
  const { setConfig } = useConfigStore()

  const runServices = async (): Promise<void> => {
    try {
      const configResult = await getConfig()
      const mappedConfig: IConfig = {
        version: configResult.version,
        env: configResult.env,
        baseUrlMiddlewareApi: configResult.baseUrlMiddlewareApi,
        crispId: configResult.crispId,
        crispUrl: configResult.crispUrl,
        docusignSrc: configResult.docusignSrc,
        docusignEnvironment: configResult.docusignEnvironment,
        docusignAccountId: configResult.docusignAccountId,
        docusignClickwrapId: configResult.docusignClickwrapId,
        idGroupAgree: configResult.idGroupAgree,
        matomoId: configResult.matomoId,
        matomoUrl: configResult.matomoUrl,
        mixDataUrl: configResult.mixDataUrl,
        animationUrl: configResult.animationUrl,
        signatureUrl: configResult.signatureUrl,
        wordPressUrl: configResult.wordPressUrl,
        tmp_baseUrlImxApi: configResult.tmp_baseUrlImxApi,
        tmp_imxApiKey: configResult.tmp_imxApiKey
      }
      setConfig(mappedConfig)
    } catch (error) {
      if (error instanceof Error) {
        toast.displayError(error)
      }
      throw error
    }
  }

  return useRequest<void>({
    runServices
  })
}
