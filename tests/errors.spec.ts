import { describe, expect, it } from '@jest/globals'
import {
  isMySqlAdapterError,
  isMySqlAuthError,
  isMySqlConnectionError,
  isMySqlQueryError,
  MySqlAdapterError,
  MySqlAuthError,
  MySqlConnectionError,
  MySqlQueryError,
  MySqlTransactionError
} from '#/errors/index'
import { getRootCause } from '#/utils/index'

describe('errors', () => {
  it('creates MySqlAdapterError with optional cause', () => {
    const cause = new Error('root')
    const error = new MySqlAdapterError('adapter failed', cause)

    expect(error).toBeInstanceOf(Error)
    expect(error.name).toBe('MySqlAdapterError')
    expect(error.message).toBe('adapter failed')
    expect(error.cause).toBe(cause)
    expect(isMySqlAdapterError(error)).toBe(true)
    expect(isMySqlAdapterError(cause)).toBe(false)
    expect(isMySqlAdapterError(null)).toBe(false)
  })

  it('creates MySqlAuthError and checks type guard', () => {
    const cause = new Error('bad password')
    const error = new MySqlAuthError('auth failed', cause)

    expect(error).toBeInstanceOf(MySqlAdapterError)
    expect(error.name).toBe('MySqlAuthError')
    expect(error.cause).toBe(cause)
    expect(isMySqlAuthError(error)).toBe(true)
    expect(isMySqlAuthError(new MySqlAdapterError('other'))).toBe(false)
  })

  it('creates MySqlConnectionError and checks type guard', () => {
    const cause = new Error('ECONNREFUSED')
    const error = new MySqlConnectionError('conn failed', cause)

    expect(error).toBeInstanceOf(MySqlAdapterError)
    expect(error.name).toBe('MySqlConnectionError')
    expect(error.cause).toBe(cause)
    expect(isMySqlConnectionError(error)).toBe(true)
    expect(isMySqlConnectionError(new Error('other'))).toBe(false)
  })

  it('creates MySqlQueryError and checks type guard', () => {
    const cause = new Error('syntax error')
    const error = new MySqlQueryError(
      'query failed',
      'SELECT * FROM users WHERE id = ?',
      [1],
      cause
    )

    expect(error).toBeInstanceOf(MySqlAdapterError)
    expect(error.name).toBe('MySqlQueryError')
    expect(error.query).toBe('SELECT * FROM users WHERE id = ?')
    expect(error.params).toEqual([1])
    expect(error.cause).toBe(cause)
    expect(isMySqlQueryError(error)).toBe(true)
    expect(isMySqlQueryError(new MySqlAdapterError('other'))).toBe(false)
  })

  it('creates MySqlTransactionError with cause and rollbackError', () => {
    const cause = new Error('tx error')
    const rollbackError = new Error('rollback failed')
    const error = new MySqlTransactionError('tx failed', cause, rollbackError)

    expect(error).toBeInstanceOf(MySqlAdapterError)
    expect(error.name).toBe('MySqlTransactionError')
    expect(error.cause).toBe(cause)
    expect(error.rollbackError).toBe(rollbackError)
  })

  it('resolves root cause across chains and handles cycles', () => {
    const root = new Error('root')
    const middle = new MySqlAdapterError('middle', root)
    const top = new MySqlQueryError('top', 'SELECT 1', [], middle)

    expect(getRootCause(top)).toBe(root)
    expect(getRootCause(root)).toBe(root)

    const a = new Error('a') as Error & { cause?: Error }
    const b = new Error('b') as Error & { cause?: Error }
    a.cause = b
    b.cause = a
    expect(getRootCause(a)).toBe(b)
  })
})
