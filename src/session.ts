import { NoopCache, type Cache } from 'drizzle-orm/cache/core'
import type { WithCacheConfig } from 'drizzle-orm/cache/core/types'
import { entityKind } from 'drizzle-orm/entity'
import { NoopLogger, type Logger } from 'drizzle-orm/logger'
import {
  MySqlAsyncPreparedQuery,
  MySqlAsyncSession,
  MySqlAsyncTransaction,
  MySqlDialect,
  type AnyMySqlMapper,
  type MySqlPreparedQueryConfig,
  type MySqlQueryResultHKT,
  type MySqlTransactionConfig
} from 'drizzle-orm/mysql-core'
import type { AnyRelations, EmptyRelations } from 'drizzle-orm/relations'
import { sql, type Query } from 'drizzle-orm/sql'
import {
  Pool,
  withSavepoint,
  type CommandResult,
  type Connection,
  type SqlPrimitive
} from 'mysql-next'
import { MySqlTransactionError } from './errors/index.js'
import { isQueryRows, toError, toRowArrays } from './utils/index.js'

export type MySqlRichClient = Pool | Connection

export interface MySqlRichQueryResultHKT extends MySqlQueryResultHKT {
  type: CommandResult
}

export interface MySqlRichSessionOptions {
  logger?: Logger
  cache?: Cache
}

type QueryMode = 'arrays' | 'objects' | 'raw'
type QueryMetadata = {
  type: 'select' | 'update' | 'delete' | 'insert'
  tables: string[]
}

export class MySqlRichTransaction<
  TRelations extends AnyRelations = EmptyRelations
> extends MySqlAsyncTransaction<MySqlRichQueryResultHKT, TRelations> {
  static readonly [entityKind] = 'MySqlRichTransaction'
  private readonly txDialect: MySqlDialect

  constructor(
    dialect: MySqlDialect,
    session: MySqlAsyncSession<MySqlRichQueryResultHKT, TRelations>,
    relations: TRelations,
    nestedIndex: number,
    private readonly connection: Connection,
    private readonly options: MySqlRichSessionOptions
  ) {
    super(dialect, session, relations, nestedIndex)
    this.txDialect = dialect
  }

  async transaction<T>(
    transaction: (tx: MySqlRichTransaction<TRelations>) => Promise<T>
  ): Promise<T> {
    const savepointName = `sp${this.nestedIndex + 1}`
    return withSavepoint(this.connection, savepointName, async () => {
      const session = new MySqlRichSession(
        this.connection,
        this.txDialect,
        this.relations,
        this.options
      )
      return transaction(
        new MySqlRichTransaction(
          this.txDialect,
          session,
          this.relations,
          this.nestedIndex + 1,
          this.connection,
          this.options
        )
      )
    })
  }
}

export class MySqlRichSession<
  TRelations extends AnyRelations = EmptyRelations
> extends MySqlAsyncSession<MySqlRichQueryResultHKT, TRelations> {
  static readonly [entityKind] = 'MySqlRichSession'
  private readonly logger: Logger
  private readonly cache: Cache

  constructor(
    private readonly client: MySqlRichClient,
    dialect: MySqlDialect,
    private readonly relations: TRelations,
    private readonly options: MySqlRichSessionOptions
  ) {
    super(dialect)
    this.logger = options.logger ?? new NoopLogger()
    this.cache = options.cache ?? new NoopCache()
  }

  prepareQuery<T extends MySqlPreparedQueryConfig>(
    query: Query,
    mode: QueryMode,
    mapper?: AnyMySqlMapper,
    queryMetadata?: QueryMetadata,
    cacheConfig?: WithCacheConfig
  ): MySqlAsyncPreparedQuery<T> {
    const { client } = this
    const executor = async (params?: unknown[]) => {
      const result = await client.query(query.sql, params as SqlPrimitive[])
      if (isQueryRows(result)) {
        return mode === 'arrays' ? toRowArrays(result) : result
      }
      if (mapper) {
        return {
          insertId: result.lastInsertId,
          affectedRows: result.affectedRows
        }
      }
      return result
    }

    return new MySqlAsyncPreparedQuery<T>(
      executor,
      undefined,
      query,
      mapper,
      mode,
      this.logger,
      this.cache,
      queryMetadata,
      cacheConfig
    )
  }

  async transaction<T>(
    transaction: (tx: MySqlRichTransaction<TRelations>) => Promise<T>,
    config?: MySqlTransactionConfig
  ): Promise<T> {
    const runInConnection = async (connection: Connection): Promise<T> => {
      const session = new MySqlRichSession(
        connection,
        this.dialect,
        this.relations,
        this.options
      )
      const tx = new MySqlRichTransaction(
        this.dialect,
        session,
        this.relations,
        0,
        connection,
        this.options
      )

      try {
        if (config) {
          const setSql = this.getSetTransactionSQL(config)
          if (setSql) {
            await tx.execute(setSql)
          }
          const startSql = this.getStartTransactionSQL(config)
          await tx.execute(startSql ?? sql`begin`)
        } else {
          await tx.execute(sql`begin`)
        }
        const result = await transaction(tx)
        await tx.execute(sql`commit`)
        return result
      } catch (error) {
        try {
          await tx.execute(sql`rollback`)
        } catch (rollbackError) {
          throw new MySqlTransactionError(
            'Transaction failed and rollback failed',
            toError(error),
            toError(rollbackError)
          )
        }
        throw error
      }
    }

    return this.client instanceof Pool
      ? this.client.withConnection(runInConnection)
      : runInConnection(this.client)
  }
}
