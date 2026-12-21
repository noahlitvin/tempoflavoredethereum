import type { ReactNode } from 'react'

type Column =
  | string
  | {
      label: string
      sort?: 'ascending' | 'descending' | 'none'
      content: ReactNode
    }

type TableProps = {
  name: string
  className?: string
  columns: Column[]
  children: ReactNode
  loading?: boolean
  ghostCount?: number
  after?: ReactNode
}

export function Ghost({ width = 80 }: { width?: number }) {
  return <span className="value-ghost" style={{ width }} aria-hidden="true" />
}

export function GhostRows({ count = 10, columns }: { count?: number; columns: number }) {
  return Array.from({ length: count }, (_, index) => (
    <tr className="table-ghost" key={'pending-' + index} aria-hidden="true">
      {Array.from({ length: columns }, (_, i) => (
        <td key={i} />
      ))}
    </tr>
  ))
}

// A failed background refresh should never push the current rows out of view.
export function RefreshNotice({ retry }: { retry: () => void }) {
  return (
    <div className="refresh-notice" role="status">
      Showing earlier data
      <button className="btn" onClick={retry}>
        Retry
      </button>
    </div>
  )
}

// Keep the header, loaded rows and scroll container mounted during pagination.
export function ExplorerTable({
  name,
  className,
  columns,
  children,
  loading,
  ghostCount,
  after,
}: TableProps) {
  return (
    <section className="panel">
      <div className="table-wrap">
        <table className={className} aria-label={name} aria-busy={!!loading}>
          <thead>
            <tr>
              {columns.map((column) =>
                typeof column === 'string' ? (
                  <th key={column} scope="col">
                    {column}
                  </th>
                ) : (
                  <th key={column.label} scope="col" aria-sort={column.sort}>
                    {column.content}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {children}
            {loading && <GhostRows columns={columns.length} count={ghostCount} />}
          </tbody>
        </table>
      </div>
      {after}
    </section>
  )
}
