/** Problem document (RFC 9457) as returned by the API. */
export interface ApiProblem {
  type: string;
  title: string;
  status: number;
  detail?: string;
  errors?: { field: string; message: string }[];
  existingViewIds?: string[];
}

export class ApiError extends Error {
  readonly problem: ApiProblem;
  constructor(problem: ApiProblem) {
    super(problem.detail ?? problem.title);
    this.problem = problem;
  }
  /** All field errors in one line, for a message above the form: each text once, and readable without the field beside it. */
  get fieldMessages() {
    const messages = this.problem.errors?.map((e) => (e.message === 'Pflichtfeld.' ? 'Bitte fülle alle Pflichtfelder aus.' : e.message));
    return messages && [...new Set(messages)].join(' ');
  }
  fieldError(field: string) {
    return this.problem.errors?.find((e) => e.field === field)?.message;
  }
}

let stepUpHandler: ((problem: ApiProblem) => Promise<boolean>) | null = null;
let stepUpInFlight: Promise<boolean> | null = null;
/** The app shell registers a prompt that asks for a fresh TOTP code; api() then retries once. */
export const setStepUpHandler = (h: typeof stepUpHandler) => {
  stepUpHandler = h;
};
let unauthorizedHandler: (() => void) | null = null;
/** The admin app registers what happens when the session has run out ("unauthorized"): back to the sign-in page. */
export const setUnauthorizedHandler = (h: typeof unauthorizedHandler) => {
  unauthorizedHandler = h;
};
// Counts sign-outs: an answer to a request from an earlier session must not end the one that is open now.
let session = 0;
export const sessionEnded = () => {
  session++;
};
// Several requests may need the step-up at once: they share one prompt.
const openKeys = new Map<string, string>();
// randomUUID needs a secure context; clubs on plain HTTP in the local network still get a random key.
const newKey = () => crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
const stepUp = (problem: ApiProblem) => (stepUpInFlight ??= stepUpHandler!(problem).finally(() => (stepUpInFlight = null)));

/** Notify the shell after successful writes in sections represented in the navigation. */
export const waitingWorkChanged = new EventTarget();
const countedResource = /^\/(?:receipts|expense-claims|fee-runs|bank-accounts|bank-imports|bank-transactions|invoices|tasks|applications|members|police-checks)(?:\/|$)/;

/** The UI talks only to the public REST API, so every UI action is also an API action. */
export async function api<T>(path: string, init: { method?: string; body?: unknown; ifMatch?: string; responseType?: 'blob' } = {}, retried = false): Promise<T> {
  const method = init.method ?? 'GET';
  // Every write is JSON, even without payload: the server rejects other content types (CSRF guard).
  const body = method === 'GET' ? undefined : JSON.stringify(init.body ?? {});
  // Money writes need an idempotency key. The same request (path and body) keeps its key until the server answered,
  // so a double click or a retry after a lost connection cannot book twice.
  const sig = method === 'POST' ? `${path}\n${body}` : '';
  const key = sig ? (openKeys.get(sig) ?? newKey()) : '';
  if (sig) openKeys.set(sig, key);
  const headers: Record<string, string> = body ? { 'content-type': 'application/json', ...(key ? { 'idempotency-key': key } : {}) } : {};
  // Optimistic concurrency: the server refuses with 412 when the record changed since it was read.
  if (init.ifMatch) headers['if-match'] = `"${init.ifMatch}"`;
  const startedIn = session;
  let res: Response;
  try {
    res = await fetch(`/api/v1${path}`, { method, headers, body, credentials: 'same-origin' });
  } catch {
    throw new ApiError({ type: 'network', title: 'Keine Verbindung zum Server. Bitte prüfe Deine Internetverbindung.', status: 0 });
  }
  // The server answered: the outcome is known (a stored success or a failure that freed the key).
  // A 5xx leaves the outcome open (the write may have committed): keep the key, so a retry cannot book twice.
  if (sig && res.status !== 409 && res.status < 500) openKeys.delete(sig);
  if (res.ok && method !== 'GET' && countedResource.test(path)) waitingWorkChanged.dispatchEvent(new Event('change'));
  if (res.status === 204) return undefined as T;
  if (res.ok && init.responseType === 'blob') return await res.blob() as T;
  const data = await res.json().catch(() => ({ title: 'Keine Antwort vom Server.', status: res.status, type: 'network' }));
  if (!res.ok) {
    // A run-out session answers "unauthorized". A wrong password (invalid-credentials) and the silent "who am I?" are not that.
    if (res.status === 401 && String((data as ApiProblem).type).endsWith('/unauthorized') && path !== '/auth/me' && startedIn === session) unauthorizedHandler?.();
    if (!retried && res.status === 403 && String((data as ApiProblem).type).endsWith('/step-up-required') && stepUpHandler && (await stepUp(data as ApiProblem))) return api<T>(path, init, true);
    throw new ApiError(data as ApiProblem);
  }
  return data as T;
}

/** Uploads one file as raw bytes (the only non-JSON write the API accepts). */
export async function uploadFile<T>(path: string, file: File, query: Record<string, string | undefined>, retried = false): Promise<T> {
  // The name goes in a header, never in the URL (URLs end up in logs; names can be personal).
  const qs = new URLSearchParams(Object.entries(query).filter((e): e is [string, string] => !!e[1] && e[0] !== 'name'));
  let res: Response;
  try {
    res = await fetch(`/api/v1${path}${qs.size ? `?${qs}` : ''}`, { method: 'POST', headers: { 'content-type': 'application/octet-stream', 'x-file-type': file.type || 'application/octet-stream', 'x-file-name': encodeURIComponent(query.name ?? file.name) }, body: file, credentials: 'same-origin' });
  } catch {
    throw new ApiError({ type: 'network', title: 'Keine Verbindung zum Server. Bitte prüfe Deine Internetverbindung.', status: 0 });
  }
  const data = await res.json().catch(() => ({ title: res.status === 413 ? 'Die Datei ist zu groß.' : 'Keine Antwort vom Server.', status: res.status, type: 'network' }));
  if (!res.ok) {
    // Like api(): a fresh second factor is asked for once, then the same file goes up again.
    if (!retried && res.status === 403 && String((data as ApiProblem).type).endsWith('/step-up-required') && stepUpHandler && (await stepUp(data as ApiProblem))) return uploadFile<T>(path, file, query, true);
    throw new ApiError(data as ApiProblem);
  }
  return data as T;
}

/** Uploads several files one after another; returns the error text of the first failure. */
export async function uploadAll(files: FileList | File[], query: Record<string, string | undefined>) {
  for (const f of Array.from(files)) {
    try {
      await uploadFile('/files', f, query);
    } catch (err) {
      return `${f.name}: ${err instanceof ApiError ? (err.problem.detail ?? err.problem.title) : 'Hochladen fehlgeschlagen.'}`;
    }
  }
  return undefined;
}

/**
 * Fetches a PDF and saves it under the file name the server sends. Without a body it is a GET. These routes
 * answer with the file itself, not JSON, so they go past `api()`; a refusal still arrives as a problem.
 */
export async function downloadPdf(path: string, body?: unknown) {
  const res = await fetch(`/api/v1${path}`, body === undefined ? { credentials: 'same-origin' } : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' });
  if (!res.ok) throw new ApiError(await res.json());
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? 'Dokument.pdf';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
