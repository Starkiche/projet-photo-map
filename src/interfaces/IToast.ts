export interface IToast {
  message: string
  type?: TOAST_TYPE
  showToast?: boolean
  keepWhenPageChange?: boolean
  hideCloseButton?: boolean
}

export enum TOAST_TYPE {
  SUCCESS = 'SUCCESS',
  INFO = 'INFO',
  WARNING = 'WARNING',
  ERROR = 'ERROR'
}
