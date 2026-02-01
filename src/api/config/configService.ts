import axios from 'axios'
import type { IGetConfigResponse } from './interfaces/IGetConfig'

export const getConfig = async (): Promise<IGetConfigResponse> => {
  const url = `/internalConfig.json`
  const response = await axios.get(url)
  return response.data
}
