export class MySqlAdapterError extends Error {
  readonly cause?: Error

  constructor(message: string, cause?: Error) {
    super(message)
    this.name = 'MySqlAdapterError'
    this.cause = cause
    Error.captureStackTrace(this, MySqlAdapterError)
  }
}

export const isMySqlAdapterError = (
  error: unknown
): error is MySqlAdapterError => error instanceof MySqlAdapterError
