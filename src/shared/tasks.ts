import { z } from 'zod';
import { patchOf } from './patch.ts';

export const taskInput = z.object({
  title: z.string().trim().min(1, 'Pflichtfeld.').max(200),
  note: z.string().trim().max(2000).nullish(),
  dueOn: z.iso.date().nullish(),
  assigneeUserId: z.uuid().nullish(),
  /** instead of a person: every access whose address is the one of a current member of the group */
  assigneeGroupId: z.uuid().nullish(),
  memberId: z.uuid().nullish(),
});
export const taskPatch = patchOf(taskInput.omit({ memberId: true })).extend({ done: z.boolean().optional() });
export const task = z.object({
  id: z.uuid(),
  title: z.string(),
  note: z.string().nullable(),
  dueOn: z.string().nullable(),
  overdue: z.boolean(),
  assignee: z.object({ id: z.uuid(), name: z.string() }).nullable(),
  /** `people`: how many active accesses are responsible today */
  assigneeGroup: z.object({ id: z.uuid(), name: z.string(), people: z.number() }).nullable(),
  /** only when the viewer may read that member */
  member: z.object({ id: z.uuid(), name: z.string() }).nullable(),
  done: z.boolean(),
  doneAt: z.string().nullable(),
  createdBy: z.string(),
  /** creator, assignee (or one of the group) or administrator */
  canEdit: z.boolean(),
  /** creator or administrator */
  canDelete: z.boolean(),
});
export const taskGroup = z.object({ id: z.uuid(), name: z.string(), people: z.number() });
export type Task = z.infer<typeof task>;
