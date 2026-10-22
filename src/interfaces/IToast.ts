export interface IToast {
  message: string
  type?: TOAST_TYPE
  showToast?: boolean
  keepWhenPageChange?: boolean
  hideCloseButton?: boolean
  // Ligne ajoutée sous le message, suivie d'une pastille « Premium » qui mène à la page Premium.
  premiumHint?: string
}

export enum TOAST_TYPE {
  SUCCESS = 'SUCCESS',
  INFO = 'INFO',
  WARNING = 'WARNING',
  ERROR = 'ERROR'
}
