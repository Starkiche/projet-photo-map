export interface IActionBtn {
  label: string
  icon: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  action: (...args: any[]) => void
  accessRights?: string[]
}
