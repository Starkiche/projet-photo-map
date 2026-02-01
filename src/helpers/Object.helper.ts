export const isObjectEmpty = (obj: object) => {
  return obj && obj.constructor === Object && Object.keys(obj).length === 0
}

type ExpandRecursively<T> = T extends object
  ? T extends infer O
    ? { [K in keyof O]: ExpandRecursively<O[K]> }
    : never
  : T

type RemoveNull<T> = ExpandRecursively<{ [K in keyof T]: Exclude<RemoveNull<T[K]>, null> }>

export const removeEmptyRecusive = <T extends object>(obj: T): RemoveNull<T> => {
  return Object.fromEntries(
    Object.entries(obj)
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      .filter(([_, v]) => v != null && v != undefined && v != '')
      .map(([k, v]) => [k, v === Object(v) ? removeEmptyRecusive(v) : v])
  ) as RemoveNull<T>
}

export const removeEmpty = <T extends object>(obj: T): RemoveNull<T> => {
  return Object.fromEntries(
    Object.entries(obj)
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      .filter(([_, v]) => v != null && v != undefined && v != '')
  ) as RemoveNull<T>
}

export const removeBlankAttributes = <T>(obj: T): Partial<T> => {
  const result: Partial<T> = { ...obj }

  Object.keys(result).forEach((key) => {
    if (result[key as keyof T] === '' || result[key as keyof T] === null || result[key as keyof T] === undefined) {
      delete result[key as keyof T]
    }
  })

  return result
}

export const cleanObject = (obj: object) => {
  return Object.fromEntries(
    Object.entries(obj)
      .filter(([key, value]) => {
        if (key === 'date') {
          return value?.startDate || value?.endDate
        }
        return value !== null && value !== '' && value !== undefined
      })
      .map(([key, value]) => {
        if (key === 'date') {
          return [
            key,
            {
              startDate: value?.startDate ? value?.startDate.toISOString() : null,
              endDate: value?.endDate ? value?.endDate.toISOString() : null
            }
          ]
        }
        if (value instanceof Array) {
          value = value.join()
        }
        return [key, value]
      })
  )
}
