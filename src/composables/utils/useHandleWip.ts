import { toastStore } from '@/stores/toastStore'
import useToast from './useToast'
import { i18n } from '@/plugins/i18n'

export const useHandleWip = () => {
  const toast = useToast()
  const store = toastStore()

  const handleWipToast = (label: string) => {
    store.hideToast()
    setTimeout(() => {
      toast.displayWarning({
        message: i18n.global.t('EnvelopeListView.temp.actions.wip', { label })
      })
    }, 300)
  }

  return { handleWipToast }
}
