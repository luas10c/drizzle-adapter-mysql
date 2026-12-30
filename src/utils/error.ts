export const toError = (value: unknown): Error =>
  value instanceof Error ? value : new Error(String(value))

export function getRootCause(error: Error): Error {
  let current = error
  const seen = new Set<Error>([current])

  while (current.cause instanceof Error && !seen.has(current.cause)) {
    current = current.cause
    seen.add(current)
  }

  return current
}
