import type { QueryResult, QueryRows } from 'mysql-next'

export const isQueryRows = (result: QueryResult): result is QueryRows =>
  Array.isArray(result)

export function toRowArrays(rows: QueryRows): unknown[][] {
  if (rows.length > 0 && Array.isArray(rows[0])) {
    return rows as unknown as unknown[][]
  }
  const keys = rows.columns.map((column) => column.nameAlias || column.name)
  return rows.map((row) => keys.map((key) => row[key]))
}
