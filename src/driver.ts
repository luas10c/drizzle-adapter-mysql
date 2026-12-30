import { entityKind } from 'drizzle-orm/entity'
import { DefaultLogger } from 'drizzle-orm/logger'
import {
  MySqlAsyncDatabase,
  MySqlAsyncPreparedQuery,
  MySqlDialect,
  type DrizzleMySqlConfig,
  type MySqlPreparedQueryConfig,
  type MySqlPreparedQueryHKT
} from 'drizzle-orm/mysql-core'
import type { AnyRelations, EmptyRelations } from 'drizzle-orm/relations'
import { isConfig, type Assume } from 'drizzle-orm/utils'
import { Pool, type PoolOptions } from 'mysql-next'
import {
  MySqlRichSession,
  type MySqlRichClient,
  type MySqlRichQueryResultHKT
} from './session.js'
import { jitEnabled } from './utils/index.js'

export interface MySqlRichPreparedQueryHKT extends MySqlPreparedQueryHKT {
  type: MySqlAsyncPreparedQuery<
    Assume<this['config'], MySqlPreparedQueryConfig>
  >
}

export class MySqlRichDatabase<
  TRelations extends AnyRelations = EmptyRelations
> extends MySqlAsyncDatabase<MySqlRichQueryResultHKT, TRelations> {
  static readonly [entityKind] = 'MySqlRichDatabase'
}

export type MySqlRichDrizzleConfig<
  TRelations extends AnyRelations = EmptyRelations
> = DrizzleMySqlConfig<TRelations>

export interface MySqlRichDrizzleConfigWithConnection<
  TRelations extends AnyRelations = EmptyRelations
> extends MySqlRichDrizzleConfig<TRelations> {
  connection: string | PoolOptions
}

export interface MySqlRichDrizzleConfigWithClient<
  TRelations extends AnyRelations = EmptyRelations,
  TClient extends MySqlRichClient = MySqlRichClient
> extends MySqlRichDrizzleConfig<TRelations> {
  client: TClient
}

function construct<
  TRelations extends AnyRelations = EmptyRelations,
  TClient extends MySqlRichClient = MySqlRichClient
>(
  client: TClient,
  config: MySqlRichDrizzleConfig<TRelations> = {}
): MySqlRichDatabase<TRelations> & { $client: TClient } {
  const dialect = new MySqlDialect({
    codecs: config.codecs,
    useJitMappers: jitEnabled(config.jit)
  })

  let logger
  if (config.logger === true) {
    logger = new DefaultLogger()
  } else if (config.logger !== false) {
    logger = config.logger
  }

  const relations = (config.relations ?? {}) as TRelations
  const session = new MySqlRichSession(client, dialect, relations, {
    logger,
    cache: config.cache
  })
  const db = new MySqlRichDatabase(dialect, session, relations) as
    MySqlRichDatabase<TRelations> & { $client: TClient }
  db.$client = client

  if (config.cache) {
    db.$cache = config.cache as unknown as typeof db.$cache
    db.$cache.invalidate = config.cache.onMutate
  }

  return db
}

export function drizzle<
  TRelations extends AnyRelations = EmptyRelations,
  TClient extends MySqlRichClient = Pool
>(
  client: TClient,
  config?: MySqlRichDrizzleConfig<TRelations>
): MySqlRichDatabase<TRelations> & { $client: TClient }
export function drizzle<TRelations extends AnyRelations = EmptyRelations>(
  connectionString: string,
  config?: MySqlRichDrizzleConfig<TRelations>
): MySqlRichDatabase<TRelations> & { $client: Pool }
export function drizzle<TRelations extends AnyRelations = EmptyRelations>(
  config:
    | MySqlRichDrizzleConfigWithConnection<TRelations>
    | MySqlRichDrizzleConfigWithClient<TRelations>
): MySqlRichDatabase<TRelations> & { $client: MySqlRichClient }
export function drizzle(
  first:
    | MySqlRichClient
    | string
    | MySqlRichDrizzleConfigWithConnection
    | MySqlRichDrizzleConfigWithClient,
  second?: MySqlRichDrizzleConfig
) {
  if (typeof first === 'string') {
    return construct(new Pool(first), second)
  }

  if (isConfig(first)) {
    if ('client' in first && first.client) {
      const { client, ...config } = first
      return construct(client, config)
    }
    if ('connection' in first) {
      const { connection, ...config } = first
      return construct(new Pool(connection), config)
    }
  }

  return construct(first as MySqlRichClient, second)
}
