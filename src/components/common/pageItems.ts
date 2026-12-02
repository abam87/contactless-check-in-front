/** Сколько страниц показывается целиком, без пропусков. */
const ALL_PAGES_UP_TO = 7

/**
 * Какие номера показать: первая, последняя и три вокруг текущей; остальное — пропуск (`'gap'`).
 * Пропуск, за которым спряталась бы одна страница, заменяется самой страницей.
 */
export function pageItems(page: number, count: number): (number | 'gap')[] {
  if (count <= ALL_PAGES_UP_TO) return Array.from({ length: count }, (_, index) => index + 1)

  // Окно из трёх страниц; у краёв оно прижимается к краю, а не сжимается.
  const start = Math.min(Math.max(page - 1, 1), count - 2)
  const shown = new Set([1, start, start + 1, start + 2, count])
  if (shown.has(3)) shown.add(2)
  if (shown.has(count - 2)) shown.add(count - 1)

  const items: (number | 'gap')[] = []
  let previous = 0
  for (const number of [...shown].sort((a, b) => a - b)) {
    if (number - previous > 1) items.push('gap')
    items.push(number)
    previous = number
  }
  return items
}
