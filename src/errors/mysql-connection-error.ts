import { MySqlAdapterError } from './mysql-adapter-error.js'

export class MySqlConnectionError extends MySqlAdapterError {
  constructor(message: string, cause?: Error) {
    super(message, cause)
    this.name = 'MySqlConnectionError'
  }
}

export const isMySqlConnectionError = (
  error: unknown
): error is MySqlConnectionError => error instanceof MySqlConnectionError
