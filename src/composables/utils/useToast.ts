import { TOAST_TYPE, type IToast } from '@/interfaces/IToast'
import { i18n } from '@/plugins/i18n'
import { toastStore } from '@/stores/toastStore'
import { storeToRefs } from 'pinia'

export const defaultToast: Record<TOAST_TYPE, IToast> = {
  [TOAST_TYPE.ERROR]: {
    showToast: false,
    message: i18n.global.t('base.toast.error'),
    keepWhenPageChange: false,
    type: TOAST_TYPE.ERROR
  },
  [TOAST_TYPE.SUCCESS]: {
    showToast: false,
    message: i18n.global.t('base.toast.success'),
    keepWhenPageChange: false,
    type: TOAST_TYPE.SUCCESS
  },
  [TOAST_TYPE.INFO]: {
    showToast: false,
    message: '',
    keepWhenPageChange: false,
    type: TOAST_TYPE.INFO
  },
  [TOAST_TYPE.WARNING]: {
    showToast: false,
    message: i18n.global.t('base.toast.warning'),
    keepWhenPageChange: false,
    type: TOAST_TYPE.WARNING
  }
}

type ToastArg = { message: string; keepWhenPageChange?: boolean; hideCloseButton?: boolean; premiumHint?: string }

const useToast = () => {
  const store = toastStore()
  const { toast } = storeToRefs(store)
  const { setToast, hideToast } = store

  const display = (type: TOAST_TYPE, arg?: ToastArg) => {
    hideToast()
    setToast({
      ...defaultToast[type],
      ...arg,
      keepWhenPageChange: arg?.keepWhenPageChange ?? false,
      hideCloseButton: arg?.hideCloseButton ?? false,
      premiumHint: arg?.premiumHint
    })
  }

  // Session expirée (« Invalid token » renvoyé par le serveur) : déjà gérée par une déconnexion et un
  // retour vers /bienvenue (main.ts) — pas de message technique en plus.
  const displayError = (arg?: ToastArg) => {
    if (arg?.message?.includes('Invalid token')) return
    display(TOAST_TYPE.ERROR, arg)
  }
  const displaySuccess = (arg?: ToastArg) => display(TOAST_TYPE.SUCCESS, arg)
  const displayInfo = (arg?: ToastArg) => display(TOAST_TYPE.INFO, arg)
  const displayWarning = (arg?: ToastArg) => display(TOAST_TYPE.WARNING, arg)

  return {
    toast,
    displayError,
    displaySuccess,
    displayInfo,
    displayWarning
  }
}
export default useToast
