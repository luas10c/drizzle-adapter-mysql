import { MySqlAdapterError } from './mysql-adapter-error.js'

export class MySqlQueryError extends MySqlAdapterError {
  readonly query: string
  readonly params?: unknown[]

  constructor(
    message: string,
    query: string,
    params?: unknown[],
    cause?: Error
  ) {
    super(message, cause)
    this.name = 'MySqlQueryError'
    this.query = query
    this.params = params
  }
}

export const isMySqlQueryError = (error: unknown): error is MySqlQueryError =>
  error instanceof MySqlQueryError
