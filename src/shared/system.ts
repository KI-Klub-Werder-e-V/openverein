import { z } from 'zod';

export const instanceVersion = z.object({
  version: z.string(),
  /** when this build was made, i.e. the last update; null when it runs without a build (development) */
  updatedAt: z.string().nullable(),
  /** to run on the server; null where an operator updates the installation (several clubs) */
  updateCommand: z.string().nullable(),
});
export type InstanceVersion = z.infer<typeof instanceVersion>;

export const latestRelease = z.object({
  version: z.string(),
  newer: z.boolean(),
  publishedAt: z.string(),
  /** release notes in Markdown, as written on GitHub */
  notes: z.string(),
  url: z.string(),
});
export type LatestRelease = z.infer<typeof latestRelease>;

/** True when release a (x.y.z) comes after b. */
export function isNewer(a: string, b: string) {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number));
  const i = x!.findIndex((n, k) => n !== y![k]);
  return i >= 0 && x![i]! > y![i]!;
}
