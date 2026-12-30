import { MySqlAdapterError } from './mysql-adapter-error.js'

export class MySqlAuthError extends MySqlAdapterError {
  constructor(message: string, cause?: Error) {
    super(message, cause)
    this.name = 'MySqlAuthError'
  }
}

export const isMySqlAuthError = (error: unknown): error is MySqlAuthError =>
  error instanceof MySqlAuthError
