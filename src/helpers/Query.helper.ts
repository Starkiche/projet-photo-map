export const parseQueryValue = (value: unknown): unknown => {
  if (
    typeof value === 'string' &&
    ((value.startsWith('{') && value.endsWith('}')) ||
      (value.startsWith('[') && value.endsWith(']')) ||
      (value.startsWith('"') && value.endsWith('"')))
  ) {
    if (value.startsWith('{') || value.startsWith('[')) {
      return JSON.parse(value)
    } else {
      return value.replace(/"/g, '')
    }
  } else if (typeof value === 'string' && value.includes(',')) {
    return value.split(',')
  }
  return value
}
