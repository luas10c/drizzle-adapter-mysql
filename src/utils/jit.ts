export function jitEnabled(jit?: boolean): boolean {
  if (!jit) {
    return false
  }
  try {
    return new Function('input', '"use strict"; return input;')(true) === true
  } catch {
    return false
  }
}
