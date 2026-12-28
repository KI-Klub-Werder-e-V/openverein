import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, sessionEnded, setUnauthorizedHandler } from './api.ts';

const problem = (status: number, type: string) => new Response(JSON.stringify({ type: `https://openverein.org/problems/${type}`, title: 'x', status }), { status, headers: { 'content-type': 'application/json' } });

afterEach(() => {
  setUnauthorizedHandler(null);
  vi.unstubAllGlobals();
});

describe('api() and a run-out session', () => {
  it('calls the handler for an "unauthorized" answer and still throws', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(problem(401, 'unauthorized')));
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    await expect(api('/members')).rejects.toBeInstanceOf(ApiError);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it.each(['invalid-credentials', 'ticket-expired', 'invalid-code', 'invalid-passkey', 'locked'])('ignores a 401 of type %s', async (type) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(problem(401, type)));
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    await expect(api('/auth/login/totp', { method: 'POST', body: {} })).rejects.toBeInstanceOf(ApiError);
    expect(handler).not.toHaveBeenCalled();
  });

  it('ignores the silent "who am I?" and other statuses', async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(problem(401, 'unauthorized')));
    await expect(api('/auth/me')).rejects.toBeInstanceOf(ApiError);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(problem(403, 'forbidden')));
    await expect(api('/members')).rejects.toBeInstanceOf(ApiError);
    expect(handler).not.toHaveBeenCalled();
  });

  it('ignores a late answer to a request from an earlier session', async () => {
    let answer!: (r: Response) => void;
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(new Promise<Response>((r) => { answer = r; })));
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    const late = api('/members');
    sessionEnded();
    answer(problem(401, 'unauthorized'));
    await expect(late).rejects.toBeInstanceOf(ApiError);
    expect(handler).not.toHaveBeenCalled();
  });

  it('works without a registered handler', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(problem(401, 'unauthorized')));
    await expect(api('/members')).rejects.toBeInstanceOf(ApiError);
  });
});
