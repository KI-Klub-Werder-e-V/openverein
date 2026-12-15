import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { brandOnDark } from '../../shared/organization.ts';
import { api } from './api.ts';

export interface Branding { name: string | null; portalName: string | null; brandPrimary: string | null; brandSecondary: string | null; logoUrl: string | null }

/** The club's name, portal name, colours and logo; public, so the sign-in pages have it before anyone signs in.
 *  Unreachable: OpenVerein's own look. */
export function useBranding() {
  return useQuery({ queryKey: ['branding'], queryFn: () => api<Branding>('/public/branding').catch((): Branding => ({ name: null, portalName: null, brandPrimary: null, brandSecondary: null, logoUrl: null })), staleTime: 5 * 60_000, retry: false }).data;
}

/** Club colours override the token defaults on <html>, so sheets and popovers outside the shell follow too. */
export function useBrandColors(primary: string | null | undefined, secondary: string | null | undefined) {
  useEffect(() => {
    const lightDark = CSS.supports('color', 'light-dark(#000, #fff)');
    const ld = (light: string, dark: string) => (lightDark ? `light-dark(${light}, ${dark})` : light);
    const night = secondary && brandOnDark(secondary);
    const text = secondary && ld(secondary, `color-mix(in oklab, ${night}, white 45%)`);
    const vars: Record<string, string | null | undefined> = {
      '--rail': primary,
      '--rail-raised': primary && `color-mix(in oklab, ${primary}, white 8%)`,
      '--accent': secondary && ld(secondary, night!),
      '--focus': text,
      '--accent-text': text,
      '--accent-hover': secondary && ld(`color-mix(in oklab, ${secondary}, black 14%)`, `color-mix(in oklab, ${night}, black 14%)`),
      '--accent-soft': secondary && ld(`color-mix(in oklab, ${secondary}, white 88%)`, `color-mix(in oklab, ${night}, #17212c 78%)`) /* dark --surface in tokens.css */,
    };
    const root = document.documentElement.style;
    for (const [k, v] of Object.entries(vars)) {
      if (v) root.setProperty(k, v);
      else root.removeProperty(k);
    }
    return () => Object.keys(vars).forEach((k) => root.removeProperty(k));
  }, [primary, secondary]);
}
