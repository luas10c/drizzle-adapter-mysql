import { describe, expect, it, jest } from '@jest/globals'
import { entityKind } from 'drizzle-orm/entity'
import { MySqlDialect, type AnyMySqlMapper } from 'drizzle-orm/mysql-core'
import { Pool, type Connection, type QueryRows } from 'mysql-next'
import { MySqlTransactionError } from '#/errors/index'
import { MySqlRichSession, MySqlRichTransaction } from '#/session'

function createRows(
  rows: Record<string, unknown>[],
  columns: { name: string, nameAlias?: string }[]
): QueryRows {
  return Object.assign([...rows], { columns }) as unknown as QueryRows
}

describe('MySqlRichSession and MySqlRichTransaction', () => {
  const dialect = new MySqlDialect()

  it('exposes entityKind on session and transaction', () => {
    expect(MySqlRichSession[entityKind]).toBe('MySqlRichSession')
    expect(MySqlRichTransaction[entityKind]).toBe('MySqlRichTransaction')
  })

  it('prepares and executes queries for rows in arrays and objects modes', async () => {
    const rows = createRows(
      [{ id: 1, full_name: 'Alice' }],
      [{ name: 'id' }, { name: 'name', nameAlias: 'full_name' }]
    )
    const query = jest.fn(async () => rows)
    const client = { query } as unknown as Connection
    const session = new MySqlRichSession(client, dialect, {}, {})

    const arraysPrepared = session.prepareQuery(
      { sql: 'SELECT id, name AS full_name FROM users', params: [] },
      'arrays'
    )
    expect(await arraysPrepared.execute()).toEqual([[1, 'Alice']])
    expect(query).toHaveBeenCalledWith(
      'SELECT id, name AS full_name FROM users',
      []
    )

    const objectsPrepared = session.prepareQuery(
      { sql: 'SELECT id, name AS full_name FROM users', params: [1] },
      'objects'
    )
    expect(await objectsPrepared.execute()).toBe(rows)
  })

  it('preserves array rows when mysql-next returns rowsAsArray results', async () => {
    const arrayRows = Object.assign([[1, 'Alice']], {
      columns: [{ name: 'id' }, { name: 'name' }],
      count: 1
    }) as unknown as QueryRows
    const query = jest.fn(async () => arrayRows)
    const client = { query } as unknown as Connection
    const session = new MySqlRichSession(client, dialect, {}, {})

    const prepared = session.prepareQuery(
      { sql: 'SELECT id, name FROM users', params: [] },
      'arrays'
    )
    expect(await prepared.execute()).toBe(arrayRows)
  })

  it('returns mapped and raw command results', async () => {
    const commandResult = {
      affectedRows: 2,
      lastInsertId: 42n,
      statusFlags: 0,
      warnings: 0,
      message: '',
      count: 2,
      command: 'INSERT'
    }
    const query = jest.fn(async () => commandResult)
    const client = { query } as unknown as Connection
    const session = new MySqlRichSession(client, dialect, {}, {})

    const mappedPrepared = session.prepareQuery(
      { sql: 'INSERT INTO users VALUES (?)', params: [] },
      'objects',
      ((v: unknown) => v) as unknown as AnyMySqlMapper
    )
    expect(await mappedPrepared.execute()).toEqual({
      insertId: 42n,
      affectedRows: 2
    })

    const rawPrepared = session.prepareQuery(
      { sql: 'DELETE FROM users WHERE id = ?', params: [] },
      'raw'
    )
    expect(await rawPrepared.execute()).toBe(commandResult)
  })

  it('executes transaction on Connection and commits', async () => {
    const executed: string[] = []
    const connection = {
      query: jest.fn(async (sqlText: string) => {
        executed.push(sqlText)
        return { affectedRows: 0, lastInsertId: 0 }
      })
    } as unknown as Connection
    const session = new MySqlRichSession(connection, dialect, {}, {})

    const result = await session.transaction(async (tx) => {
      expect(tx).toBeInstanceOf(MySqlRichTransaction)
      return 'ok'
    })

    expect(result).toBe('ok')
    expect(executed).toEqual(['begin', 'commit'])
  })

  it('executes transaction on Pool via withConnection', async () => {
    const executed: string[] = []
    const connection = {
      query: jest.fn(async (sqlText: string) => {
        executed.push(sqlText)
        return { affectedRows: 0, lastInsertId: 0 }
      })
    } as unknown as Connection
    const pool = new Pool({ host: 'localhost', user: 'root' })
    const withConnectionSpy = jest
      .spyOn(pool, 'withConnection')
      .mockImplementation(async (fn) => fn(connection))

    const session = new MySqlRichSession(pool, dialect, {}, {})
    const result = await session.transaction(async () => 123)

    expect(result).toBe(123)
    expect(withConnectionSpy).toHaveBeenCalledTimes(1)
    expect(executed).toEqual(['begin', 'commit'])
  })

  it('applies transaction config with setTransaction and startTransaction SQL', async () => {
    const executed: string[] = []
    const connection = {
      query: jest.fn(async (sqlText: string) => {
        executed.push(sqlText)
        return { affectedRows: 0, lastInsertId: 0 }
      })
    } as unknown as Connection
    const session = new MySqlRichSession(connection, dialect, {}, {})

    await session.transaction(async () => {}, {
      isolationLevel: 'read committed',
      accessMode: 'read only',
      withConsistentSnapshot: true
    })
    expect(executed[0]).toContain('set transaction')
    expect(executed[1]).toContain('start transaction')
    expect(executed[2]).toBe('commit')

    executed.length = 0
    await session.transaction(async () => {}, {
      isolationLevel: 'repeatable read'
    })
    expect(executed[0]).toContain('set transaction')
    expect(executed[1]).toBe('begin')
    expect(executed[2]).toBe('commit')

    executed.length = 0
    await session.transaction(async () => {}, {})
    expect(executed).toEqual(['begin', 'commit'])
  })

  it('rolls back and rethrows when transaction callback fails', async () => {
    const executed: string[] = []
    const connection = {
      query: jest.fn(async (sqlText: string) => {
        executed.push(sqlText)
        return { affectedRows: 0, lastInsertId: 0 }
      })
    } as unknown as Connection
    const session = new MySqlRichSession(connection, dialect, {}, {})
    const boom = new Error('boom')

    await expect(
      session.transaction(async () => {
        throw boom
      })
    ).rejects.toBe(boom)

    expect(executed).toEqual(['begin', 'rollback'])
  })

  it('throws MySqlTransactionError when rollback also fails', async () => {
    const connection = {
      query: jest.fn(async (sqlText: string) => {
        if (sqlText === 'rollback') {
          throw 'rollback string error'
        }
        return { affectedRows: 0, lastInsertId: 0 }
      })
    } as unknown as Connection
    const session = new MySqlRichSession(connection, dialect, {}, {})

    await expect(
      session.transaction(async () => {
        throw 'non-error failure'
      })
    ).rejects.toBeInstanceOf(MySqlTransactionError)
  })

  it('supports nested transactions using savepoints', async () => {
    const executed: string[] = []
    const connection = {
      query: jest.fn(async (sqlText: string) => {
        executed.push(sqlText)
        return { affectedRows: 0, lastInsertId: 0 }
      })
    } as unknown as Connection
    const session = new MySqlRichSession(connection, dialect, {}, {})

    const result = await session.transaction(async (tx) => {
      return tx.transaction(async (nestedTx) => {
        expect(nestedTx).toBeInstanceOf(MySqlRichTransaction)
        return 'nested-ok'
      })
    })

    expect(result).toBe('nested-ok')
    expect(executed).toContain('SAVEPOINT sp_sp1')
    expect(executed).toContain('RELEASE SAVEPOINT sp_sp1')
  })
})
