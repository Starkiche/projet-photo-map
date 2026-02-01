/**
 *
 * @param {String} str
 * @returns {string}
 */
export function ucFirst(str: string) {
  return str.charAt(0).toUpperCase() + str.slice(1)
}

/**
 *
 * @param {unknown} el
 * @returns {boolean}
 */
export const isNull = (el: unknown) => String(el) === 'null' || el === null
