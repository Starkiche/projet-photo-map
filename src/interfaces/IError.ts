import { AxiosError } from 'axios'

export interface IErrorIMX {
  incidentId: string
  code: string
  messageArguments: string[]
}

export interface IErrorBFF {
  code: string
  message: string
  messageArguments: {
    incidentId: string
    code: string
    messageArguments: string[]
    messages: string[]
    faultCode: string
    faultMessage: string
  }
}

export type TypeError = Error | IErrorBFF | IErrorIMX | AxiosError | string
