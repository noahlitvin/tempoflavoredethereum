export function exportPage<T extends object>(items: T[], file: string) {
  const keys = [...new Set(items.flatMap((item) => Object.keys(item)))] as (keyof T)[]
  function cell(value: unknown) {
    const text = String(value ?? '').replaceAll('"', '""')
    // Avoid spreadsheet formula execution in untrusted token names and symbols.
    return '"' + (/^\s*[=+@-]/.test(text) ? "'" : '') + text + '"'
  }
  const rows = [keys.map(cell), ...items.map((item) => keys.map((key) => cell(item[key])))]
  const content = rows.map((row) => row.join(',')).join('\r\n')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
  link.download = file + '.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
