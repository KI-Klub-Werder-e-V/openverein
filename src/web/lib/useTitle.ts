import { useEffect } from 'react';
import { useBranding } from './branding.ts';

export function useTitle(title: string) {
  // Portal name first, then the club's own name: it is known even when nobody set a portal name, and „Seite ·
  // OpenVerein" tells a member nothing about which club they are looking at.
  const b = useBranding();
  const name = b?.portalName ?? b?.name ?? 'OpenVerein';
  useEffect(() => {
    document.title = `${title} · ${name}`;
  }, [title, name]);
}
