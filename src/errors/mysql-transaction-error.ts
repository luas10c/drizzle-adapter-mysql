import { MySqlAdapterError } from './mysql-adapter-error.js'

export class MySqlTransactionError extends MySqlAdapterError {
  readonly rollbackError?: Error

  constructor(message: string, cause?: Error, rollbackError?: Error) {
    super(message, cause)
    this.name = 'MySqlTransactionError'
    this.rollbackError = rollbackError
  }
}
