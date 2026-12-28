import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { brandInk, brandOnDark, contrast } from '../../shared/organization.ts';
import { api } from './api.ts';

export interface Branding { name: string | null; portalName: string | null; brandPrimary: string | null; brandSecondary: string | null; logoUrl: string | null }

/** The club's name, portal name, colours and logo; public, so the sign-in pages have it before anyone signs in.
 *  Unreachable: OpenVerein's own look. */
export function useBranding() {
  return useQuery({ queryKey: ['branding'], queryFn: () => api<Branding>('/public/branding').catch((): Branding => ({ name: null, portalName: null, brandPrimary: null, brandSecondary: null, logoUrl: null })), staleTime: 5 * 60_000, retry: false }).data;
}

/** Mix an opaque sRGB colour towards black (0) or white (255). */
function shade(hex: string, target: number, amount: number) {
  return '#' + [1, 3, 5].map((i) => {
    const channel = parseInt(hex.slice(i, i + 2), 16);
    return Math.round(channel + (target - channel) * amount).toString(16).padStart(2, '0');
  }).join('');
}

export function brandTokens(primary?: string | null, secondary?: string | null) {
  const vars: Record<string, string> = {};
  if (primary) {
    const ink = brandInk(primary);
    const raised = shade(primary, ink === '#000000' ? 0 : 255, 0.08);
    Object.assign(vars, {
      '--rail-transition': '0ms', '--rail': primary, '--rail-ink': ink, '--rail-ink-muted': ink,
      '--rail-raised': raised, '--rail-state-ink': brandInk(raised),
      '--rail-hover': raised, '--rail-control-hover': raised,
    });
  }
  if (secondary) {
    const hover = shade(secondary, 0, 0.14);
    const ld = (light: string, dark: string) => CSS.supports('color', 'light-dark(#000, #fff)') ? `light-dark(${light}, ${dark})` : light;
    const night = brandOnDark(secondary);
    const nightHover = brandOnDark(hover);
    const nightText = `color-mix(in oklab, ${night}, white 45%)`;
    Object.assign(vars, {
      '--accent-transition': '0ms', '--accent': ld(secondary, night), '--accent-ink': ld(brandInk(secondary), brandInk(night)),
      '--accent-hover': ld(hover, nightHover), '--accent-hover-ink': ld(brandInk(hover), brandInk(nightHover)),
      '--focus': ld(contrast(secondary, '#e8ebed') >= 3 ? secondary : 'var(--focus-light-default)', nightText),
      '--accent-text': ld(secondary, nightText),
      '--accent-soft': ld(`color-mix(in oklab, ${secondary}, white 88%)`, `color-mix(in oklab, ${night}, #17212c 78%)`),
    });
  }
  return vars;
}

/** Root tokens also reach sheets and popovers outside the shell. */
export function useBrandColors(primary: string | null | undefined, secondary: string | null | undefined) {
  useEffect(() => {
    const vars = brandTokens(primary, secondary);
    const root = document.documentElement.style;
    for (const [k, v] of Object.entries(vars)) root.setProperty(k, v);
    return () => Object.keys(vars).forEach((k) => root.removeProperty(k));
  }, [primary, secondary]);
}
