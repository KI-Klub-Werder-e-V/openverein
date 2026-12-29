import { createContext, useContext, useState, type ComponentProps, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { sortedRows, type SortOrder, type SortValue } from '../lib/tableSort.ts';

export function useTableSort(available?: readonly string[]) {
  const [selected, setOrder] = useState<SortOrder>();
  const order = selected && (!available || available.includes(selected.column)) ? selected : undefined;
  function toggle(column: string) {
    setOrder(prev => ({ column, direction: prev?.column === column && prev.direction === 'asc' ? 'desc' : 'asc' }));
  }
  const query = order ? `&sort=${encodeURIComponent(order.column)}&direction=${order.direction}` : '';
  return { order, toggle, query };
}

type Controller = ReturnType<typeof useTableSort>;
const TableSort = createContext<Controller | null>(null);

/** Paged tables pass their own controller and include its query in the request and cache key. */
export function SortTable({ controller, ...props }: ComponentProps<'table'> & { controller?: Controller }) {
  const local = useTableSort();
  return <TableSort.Provider value={controller ?? local}><table {...props} /></TableSort.Provider>;
}

export function LoadingRows({ columns, count = 1 }: { columns: number; count?: number }) {
  return Array.from({ length: count }, (_, i) => (
    <tr key={i} aria-hidden={i > 0 || undefined}>
      <td colSpan={columns}>
        {i === 0 && <span className="sr-only" role="status">Einträge werden geladen …</span>}
        <div className="skeleton" style={{ width: `${40 + (i % 3) * 15}%` }} />
      </td>
    </tr>
  ));
}

export function SortHead({ column, children, ...props }: ComponentProps<'th'> & { column: string }) {
  const { order, toggle } = useContext(TableSort)!;
  const direction = order?.column === column ? order.direction : undefined;
  const Icon = !direction ? ArrowUpDown : direction === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th {...props} scope="col" aria-sort={direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : undefined}>
      <button className="table-sort" type="button" title={direction === 'asc' ? 'Absteigend sortieren' : 'Aufsteigend sortieren'} onClick={() => toggle(column)}>
        <span>{children}</span><Icon size={14} aria-hidden />
      </button>
    </th>
  );
}

interface RowsProps<T> {
  rows: readonly T[] | undefined;
  by: Record<string, (row: T) => SortValue>;
  children: (row: T) => ReactNode;
  limit?: number;
  fixed?: (row: T) => boolean;
}

/** Separate groups (e.g. folders and files) share the table's active column. */
export function SortedRows<T>({ rows = [], by, children, limit, fixed }: RowsProps<T>) {
  const { order } = useContext(TableSort)!;
  const key = order && by[order.column];
  let result = rows;
  if (order && key) {
    const sorted = sortedRows(fixed ? rows.filter(row => !fixed(row)) : rows, key, order.direction);
    let next = 0;
    result = fixed ? rows.map(row => fixed(row) ? row : sorted[next++]!) : sorted;
  }
  return (limit === undefined ? result : result.slice(0, limit)).map(children);
}
