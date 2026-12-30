# drizzle-adapter-mysql

Modern MySQL adapter for [Drizzle ORM](https://orm.drizzle.team/) powered by [`mysql-next`](https://www.npmjs.com/package/mysql-next), built for Node.js 22+.

## Features

- Native ESM adapter for `drizzle-orm@^1.0.0-rc.4` and `mysql-next@^0.4.0`
- Supports connection strings, `PoolOptions`, `Pool`, and single `Connection` clients
- Full transaction support (isolation levels, access modes, `WITH CONSISTENT SNAPSHOT`, and nested savepoints via `withSavepoint`)
- Supports Drizzle `logger`, `cache`, `codecs`, `jit` mappers (with CSP-safe fallback), and `relations`
- Handles both object rows and `rowsAsArray` results seamlessly
- Typed error hierarchy with type guards and `getRootCause()`
- Re-exports `Connection`, `Pool`, `MySQLError`, `parseConnectionString`, and core `mysql-next` types

## Requirements

- **Node.js** `>=22.0.0`
- **Peer dependencies**: `drizzle-orm@^1.0.0-rc.4` and `mysql-next@^0.4.0`

## Installation

```bash
npm install drizzle-adapter-mysql drizzle-orm mysql-next
```

## Usage

### Connection string

```ts
import { drizzle } from 'drizzle-adapter-mysql'

const db = drizzle('mysql://root:password@localhost:3306/mydb')
```

### Configuration object with connection options

```ts
import { drizzle } from 'drizzle-adapter-mysql'

const db = drizzle({
  connection: {
    host: 'localhost',
    port: 3306,
    user: 'root',
    password: 'password',
    database: 'mydb',
    max: 10
  },
  logger: true
})
```

### Existing `Pool` or `Connection`

```ts
import { drizzle, Pool } from 'drizzle-adapter-mysql'

const pool = new Pool('mysql://root:password@localhost:3306/mydb')
const db = drizzle(pool)

// Access the underlying mysql-next client
await db.$client.end()
```

You can also pass the client inside a config object:

```ts
const db = drizzle({
  client: pool,
  logger: true,
  jit: true,
  relations
})
```

### Transactions and nested savepoints

```ts
await db.transaction(async (tx) => {
  // Runs inside a transaction on a dedicated connection
  await tx.transaction(async (nestedTx) => {
    // Runs inside a SAVEPOINT (sp1) via mysql-next withSavepoint
  })
}, {
  isolationLevel: 'read committed',
  accessMode: 'read write'
})
```

## Error Handling

The adapter exports structured error classes, type guards, and a root-cause helper:

- `MySqlAdapterError` / `isMySqlAdapterError`
- `MySqlAuthError` / `isMySqlAuthError`
- `MySqlConnectionError` / `isMySqlConnectionError`
- `MySqlQueryError` / `isMySqlQueryError`
- `MySqlTransactionError` (exposes `cause` and `rollbackError`)
- `getRootCause(error)` (safely traverses error cause chains, handling cycles)
- `MySQLError` (re-exported from `mysql-next`)

## Development

```bash
npm run build          # Compile TypeScript and resolve path aliases
npm run lint           # Run ESLint
npm test               # Run Jest unit tests
npm run test:coverage  # Run tests with 100% coverage enforcement
```

## License

MIT © [Luciano Alves](https://github.com/luas10c)
