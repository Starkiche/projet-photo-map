export interface IToast {
  message: string
  color?: string
  showToast?: boolean
  keepWhenPageChange?: boolean
  hideCloseButton?: boolean
}

export enum TOAST_TYPE {
  SUCCESS = 'SUCCESS',
  WARNING = 'WARNING',
  ERROR = 'ERROR'
}
