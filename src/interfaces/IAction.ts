import type { RIGHTS } from '@/interfaces/Rights'

export type IAction = { [x: string]: IActionBtn }

export type IActionBtn = {
  id?: string
  label: string
  icon: string
  variant?: string
  routeName?: string[]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  action: (...args: any[]) => void
  accessRights?: RIGHTS[]
}
