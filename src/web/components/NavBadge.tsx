import { createContext, useContext } from 'react';
import type { OverviewCounts } from '../../shared/auth.ts';
import { navCount } from '../lib/nav.ts';

export const NavCounts = createContext<OverviewCounts | undefined>(undefined);

export function CountBadge({ count }: { count: number }) {
  return count > 0 ? <span className="rail-count">{count}<span className="sr-only"> offen</span></span> : null;
}

export function NavBadge({ section }: { section: string }) {
  return <CountBadge count={navCount(section, useContext(NavCounts))} />;
}
