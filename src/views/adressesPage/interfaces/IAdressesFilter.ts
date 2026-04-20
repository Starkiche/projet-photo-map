import type { IAdresseType } from './IAdresseType'
import type { IPointsForts } from './IPointsForts'

export interface IAdressesFilter {
  typeOfAdress: IAdresseType[]
  pointsForts: IPointsForts[]
  title: string
  minNoteLieu?: number
  minNoteConsomables?: number
}
