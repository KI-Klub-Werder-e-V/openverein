import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, setStepUpHandler, uploadFile } from './api.ts';

const problem = { type: 'https://openverein.org/problems/step-up-required', title: 'Bitte bestätige.', status: 403 };
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const file = () => new File([new Uint8Array([1, 2, 3])], 'Unterschrift.png', { type: 'image/png' });

afterEach(() => {
  setStepUpHandler(null);
  vi.unstubAllGlobals();
});

describe('uploadFile and the second factor', () => {
  it('asks for the second factor once and sends the same file again', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(reply(403, problem)).mockResolvedValueOnce(reply(200, { ok: true }));
    vi.stubGlobal('fetch', fetchMock);
    const handler = vi.fn(async () => true);
    setStepUpHandler(handler);
    const f = file();
    await expect(uploadFile('/organization/signature', f, {})).resolves.toEqual({ ok: true });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]![1].body).toBe(f);
    expect(fetchMock.mock.calls[1]![1].body).toBe(f);
  });

  it('keeps the error when the confirmation is cancelled', async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply(403, problem));
    vi.stubGlobal('fetch', fetchMock);
    setStepUpHandler(async () => false);
    await expect(uploadFile('/organization/signature', file(), {})).rejects.toBeInstanceOf(ApiError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('asks only once, even when the server still refuses afterwards', async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply(403, problem));
    vi.stubGlobal('fetch', fetchMock);
    const handler = vi.fn(async () => true);
    setStepUpHandler(handler);
    await expect(uploadFile('/organization/signature', file(), {})).rejects.toBeInstanceOf(ApiError);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not ask for other refusals', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply(403, { ...problem, type: 'https://openverein.org/problems/forbidden' })));
    const handler = vi.fn(async () => true);
    setStepUpHandler(handler);
    await expect(uploadFile('/organization/signature', file(), {})).rejects.toBeInstanceOf(ApiError);
    expect(handler).not.toHaveBeenCalled();
  });
});

describe('fieldMessages', () => {
  const error = (messages?: string[]) => new ApiError({ type: 'validation', title: 'Die Eingaben sind nicht gültig.', status: 400, errors: messages?.map((message, i) => ({ field: `f${i}`, message })) });
  it('names each problem once and missing fields without the field beside it', () => {
    expect(error(['Pflichtfeld.', 'Pflichtfeld.', 'Höchstens 5 Zeichen.']).fieldMessages).toBe('Bitte fülle alle Pflichtfelder aus. Höchstens 5 Zeichen.');
    expect(error().fieldMessages).toBeUndefined();
  });
});
