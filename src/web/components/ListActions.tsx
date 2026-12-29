import type { ComponentProps, ReactNode } from 'react';
import { Plus } from 'lucide-react';

export function CreateButton({ children, secondary, ...props }: Pick<ComponentProps<'button'>, 'onClick' | 'disabled' | 'aria-keyshortcuts' | 'children'> & { secondary?: boolean }) {
  return <button type="button" className={secondary ? 'btn' : 'btn btn-primary'} {...props}><Plus size={16} aria-hidden />{children}</button>;
}

interface NextPage {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => Promise<unknown>;
}

export function LoadMore({ query, label = 'Weitere laden', children }: { query: NextPage; label?: string; children?: ReactNode }) {
  if (!query.hasNextPage && !children) return null;
  return (
    <div className="table-foot">
      {children}
      {query.hasNextPage && (
        <button type="button" className="btn" onClick={() => void query.fetchNextPage()}
          disabled={query.isFetchingNextPage} aria-busy={query.isFetchingNextPage}>
          {label}
        </button>
      )}
    </div>
  );
}
