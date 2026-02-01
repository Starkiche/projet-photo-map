export type IOptionsInput = IOptionInput[]

export interface IOptionInput {
  title: string
  value: string | boolean
  tooltiptext?: string
}

export type IOptionsApi = IOptionApi[]

export interface IOptionApi {
  value: string
  displayValue: string
}
