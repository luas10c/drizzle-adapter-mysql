import { afterEach, describe, expect, it, jest } from '@jest/globals'
import type { Cache } from 'drizzle-orm/cache/core'
import { entityKind } from 'drizzle-orm/entity'
import type { Logger } from 'drizzle-orm/logger'
import { MySqlAsyncDatabase } from 'drizzle-orm/mysql-core'
import { Pool } from 'mysql-next'
import { drizzle, MySqlRichDatabase } from '#/driver'
import * as entry from '#/index'

describe('drizzle driver and public exports', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('exposes entityKind and extends MySqlAsyncDatabase', () => {
    expect(MySqlRichDatabase[entityKind]).toBe('MySqlRichDatabase')
    expect(
      Object.getPrototypeOf(MySqlRichDatabase.prototype)
    ).toBe(MySqlAsyncDatabase.prototype)
  })

  it('re-exports public API from root entrypoint', () => {
    expect(entry.MySqlRichDatabase).toBe(MySqlRichDatabase)
    expect(typeof entry.drizzle).toBe('function')
    expect(typeof entry.MySqlRichSession).toBe('function')
    expect(typeof entry.MySqlRichTransaction).toBe('function')
    expect(typeof entry.Connection).toBe('function')
    expect(typeof entry.MySQLError).toBe('function')
    expect(typeof entry.Pool).toBe('function')
    expect(typeof entry.parseConnectionString).toBe('function')
  })

  it('creates database from direct client with default config', () => {
    const client = { query: jest.fn() } as unknown as Pool
    const db = drizzle(client)

    expect(db).toBeInstanceOf(MySqlRichDatabase)
    expect(db.$client).toBe(client)
  })

  it('creates database from connection string', () => {
    const db = drizzle('mysql://root:pass@localhost:3306/testdb', {
      logger: true
    })

    expect(db).toBeInstanceOf(MySqlRichDatabase)
    expect(db.$client).toBeInstanceOf(Pool)
  })

  it('creates database from config object with client', () => {
    const client = { query: jest.fn() } as unknown as Pool
    const logger: Logger = { logQuery: jest.fn() }
    const onMutate = jest.fn(async () => {})
    const cache = {
      strategy: () => 'explicit',
      get: jest.fn(async () => undefined),
      put: jest.fn(async () => {}),
      onMutate
    } as unknown as Cache

    const db = drizzle({
      client,
      logger,
      cache,
      jit: true,
      relations: {}
    })

    expect(db).toBeInstanceOf(MySqlRichDatabase)
    expect(db.$client).toBe(client)
    expect(db.$cache).toBe(cache)
    expect(db.$cache.invalidate).toBe(onMutate)
  })

  it('creates database from config object with connection string', () => {
    const db = drizzle({
      connection: 'mysql://root:pass@localhost:3306/testdb',
      logger: false
    })

    expect(db).toBeInstanceOf(MySqlRichDatabase)
    expect(db.$client).toBeInstanceOf(Pool)
  })

  it('creates database from config object with PoolOptions', () => {
    const db = drizzle({
      connection: {
        host: 'localhost',
        user: 'root',
        database: 'testdb'
      },
      jit: false
    })

    expect(db).toBeInstanceOf(MySqlRichDatabase)
    expect(db.$client).toBeInstanceOf(Pool)
  })

  it('creates database when config object has no client or connection', () => {
    const db = drizzle({
      client: undefined
    } as unknown as Parameters<typeof drizzle>[0])

    expect(db).toBeInstanceOf(MySqlRichDatabase)
  })

  it('falls back gracefully when jit Function throws', () => {
    const originalFunction = globalThis.Function
    jest.spyOn(globalThis, 'Function').mockImplementation(() => {
      throw new Error('CSP blocked')
    })

    const client = { query: jest.fn() } as unknown as Pool
    const db = drizzle(client, { jit: true })

    expect(db).toBeInstanceOf(MySqlRichDatabase)
    globalThis.Function = originalFunction
  })
})
