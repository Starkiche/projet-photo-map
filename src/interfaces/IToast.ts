export interface IToast {
  message: string
  color?: string
  showToast?: boolean
  keepWhenPageChange?: boolean
}

export enum TOAST_TYPE {
  SUCCESS = 'SUCCESS',
  WARNING = 'WARNING',
  ERROR = 'ERROR'
}
