import type { ReactNode } from 'react';

export function PageHead({ title, intro, actions, level = 1 }: { level?: 1 | 2; title: ReactNode; intro?: ReactNode; actions?: ReactNode }) {
  const Heading = level === 1 ? 'h1' : 'h2';
  return (
    <div className={level === 1 ? 'page-head' : 'page-head page-head-sub'}>
      <div>
        <Heading>{title}</Heading>
        {intro && <p>{intro}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}
