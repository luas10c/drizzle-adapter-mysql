export {
  drizzle,
  MySqlRichDatabase,
  type MySqlRichDrizzleConfig,
  type MySqlRichDrizzleConfigWithClient,
  type MySqlRichDrizzleConfigWithConnection,
  type MySqlRichPreparedQueryHKT
} from './driver.js'
export {
  MySqlRichSession,
  MySqlRichTransaction,
  type MySqlRichClient,
  type MySqlRichQueryResultHKT,
  type MySqlRichSessionOptions
} from './session.js'
export {
  isMySqlAdapterError,
  isMySqlAuthError,
  isMySqlConnectionError,
  isMySqlQueryError,
  MySqlAdapterError,
  MySqlAuthError,
  MySqlConnectionError,
  MySqlQueryError,
  MySqlTransactionError
} from './errors/index.js'
export { getRootCause } from './utils/index.js'
export {
  Connection,
  MySQLError,
  parseConnectionString,
  Pool
} from 'mysql-next'
export type {
  BigIntMode,
  ColumnInfo,
  CommandResult,
  CommandResult as MySqlRichCommandResult,
  ConnectionOptions,
  DeleteResult,
  InsertResult,
  PoolOptions,
  PoolStats,
  QueryOptions,
  QueryResult,
  QueryResult as MySqlRichRawQueryResult,
  QueryRows,
  SelectResult,
  SqlPrimitive,
  UpdateResult
} from 'mysql-next'
