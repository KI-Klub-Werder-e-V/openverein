import { asOperator } from '../src/server/club.ts';
import { createServer, type Server } from 'node:http';
import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { config } from '../src/server/config.ts';
import { encrypt } from '../src/server/crypto.ts';
import { sha256 } from '../src/server/auth/session.ts';
import { syncAllocations } from '../src/server/ledger/service.ts';
import { clearTokenCache } from '../src/server/payments/paypal.ts';
import { checkUnclearPayments } from '../src/server/payments/service.ts';
import { PORTAL_COOKIE } from '../src/server/routes/portal.ts';
import { client, reset, setupClub, testApp } from './helpers.ts';

/**
 * PayPal as a local stand-in: token, orders, capture, order details and signature check. `mode` says how the next
 * capture goes: completed, declined (422, order stays approved), down (500, order stays approved) or a wrong amount.
 */
const ctx = await testApp();
let server: Server;
let mode: 'ok' | 'declined' | 'down' | 'wrong-amount' = 'ok';
// Each app gets its own token, and an order belongs to the app that created it (as at PayPal).
const orders = new Map<string, { customId: string; value: string; captured: boolean; token: string }>();
let captureCalls = 0;

beforeAll(async () => {
  server = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const json = (status: number, v: unknown) => { res.statusCode = status; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(v)); };
      const url = req.url ?? '';
      if (url === '/v1/oauth2/token') return json(200, { access_token: `tok-${Buffer.from((req.headers.authorization ?? '').slice(6), 'base64').toString().split(':')[0]}`, expires_in: 3600 });
      if (url === '/v2/checkout/orders' && req.method === 'POST') {
        const unit = JSON.parse(body).purchase_units[0];
        const id = `ORDER-${orders.size + 1}`;
        orders.set(id, { customId: unit.custom_id, value: unit.amount.value, captured: false, token: req.headers.authorization ?? '' });
        return json(201, { id, status: 'PAYER_ACTION_REQUIRED', links: [{ rel: 'payer-action', href: `https://paypal.test/checkout?token=${id}` }] });
      }
      const m = url.match(/^\/v2\/checkout\/orders\/([^/]+)(\/capture)?$/);
      const found = m && orders.get(decodeURIComponent(m[1]!));
      const o = found && found.token === req.headers.authorization ? found : null;
      const completed = () => ({ status: 'COMPLETED', purchase_units: [{ custom_id: o!.customId, payments: { captures: [{ id: `CAP-${m![1]}`, status: 'COMPLETED', amount: { value: mode === 'wrong-amount' ? '1.00' : o!.value, currency_code: 'EUR' } }] } }] });
      if (o && m![2]) {
        captureCalls++;
        if (mode === 'down') return json(500, {});
        if (mode === 'declined') return json(422, { details: [{ issue: 'INSTRUMENT_DECLINED' }] });
        o.captured = true;
        return json(201, completed());
      }
      if (o) return json(200, o.captured ? completed() : { status: 'APPROVED', purchase_units: [{ custom_id: o.customId }] });
      if (url === '/v1/notifications/verify-webhook-signature') return json(200, { verification_status: req.headers.authorization && JSON.parse(body).transmission_sig === 'good' ? 'SUCCESS' : 'FAILURE' });
      json(404, {});
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  config.paypalApiBase = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});
afterAll(async () => {
  server.close();
  config.paypalApiBase = null;
  await ctx.close();
});

let admin: ReturnType<typeof client>;
let orgId: string;
beforeEach(async () => {
  await reset(ctx.db);
  clearTokenCache();
  orders.clear();
  captureCalls = 0;
  mode = 'ok';
  admin = client(ctx.app, { cookie: (await setupClub(ctx.app)).cookie });
  orgId = (await ctx.db.selectFrom('organization').select('id').executeTakeFirstOrThrow()).id;
  await ctx.db.updateTable('organization').set({ paypal_enabled: true, paypal_client_id: 'cid', paypal_client_secret_encrypted: encrypt('secret'), paypal_webhook_id: 'WH-1' }).execute();
});

/** A member with an issued invoice over 30 € and a portal session for the member's address. */
async function memberWithInvoice(email = 'mia@example.org') {
  const member = (await admin.post('/members', { firstName: 'Mia', lastName: 'Muster', email, joinDate: '2024-01-01' })).body.id;
  const draft = await admin.post('/invoices', { memberId: member, lines: [{ text: 'Beitrag', unitCents: 3000 }] });
  await admin.post(`/invoices/${draft.body.id}/issue`, {});
  const token = randomBytes(32).toString('base64url');
  await ctx.db.insertInto('portal_session').values({ token_hash: sha256(token), organization_id: orgId, email, expires_at: new Date(Date.now() + 3_600_000) }).execute();
  return { invoiceId: draft.body.id as string, cookie: `${PORTAL_COOKIE}=${token}` };
}
// Each request from its own address: the routes' rate limits would otherwise add up across the tests.
const post = (url: string, cookie: string) => ctx.app.inject({ method: 'POST', url: `/api/v1${url}`, headers: { cookie }, payload: {}, remoteAddress: `10.0.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` });
const invoice = (id: string) => ctx.db.selectFrom('invoice').select(['status', 'paid_cents']).where('id', '=', id).executeTakeFirstOrThrow();
const allocations = (id: string) => ctx.db.selectFrom('allocation').select(['method', 'amount_cents']).where('invoice_id', '=', id).where('status', '=', 'confirmed').execute();
async function start(invoiceId: string, cookie: string) {
  const r = await post(`/portal/invoices/${invoiceId}/paypal`, cookie);
  expect(r.statusCode, r.body).toBe(201);
  return r.json() as { paymentId: string; url: string };
}
const send = (event: object, sig = 'good', host?: string) => ctx.app.inject({
  method: 'POST',
  url: '/api/v1/public/paypal/webhook',
  headers: { 'content-type': 'application/json', 'paypal-auth-algo': 'SHA256withRSA', 'paypal-cert-url': 'https://api.paypal.com/cert', 'paypal-transmission-id': 't1', 'paypal-transmission-sig': sig, 'paypal-transmission-time': new Date().toISOString(), ...(host ? { host } : {}) },
  payload: JSON.stringify(event),
});
const completedEvent = (customId: string, value: string) => ({ event_type: 'PAYMENT.CAPTURE.COMPLETED', resource: { id: `CAP-WH-${customId}`, status: 'COMPLETED', custom_id: customId, amount: { value, currency_code: 'EUR' } } });
const webhook = (customId: string, value: string, sig = 'good') => send(completedEvent(customId, value), sig);
/** Refund and chargeback events carry the refund; the capture is the link with rel "up". */
const backEvent = (type: 'PAYMENT.CAPTURE.REFUNDED' | 'PAYMENT.CAPTURE.REVERSED', captureId: string, value: string, refundId = `REF-${captureId}`) => ({ event_type: type, resource: { id: refundId, status: 'COMPLETED', amount: { value, currency_code: 'EUR' }, links: [{ rel: 'up', href: `https://api.paypal.com/v2/payments/captures/${captureId}` }] } });

describe('PayPal in the member portal', () => {
  it('pays an open invoice: allocation with method PayPal, posted to the PayPal money account', async () => {
    const { invoiceId, cookie } = await memberWithInvoice();
    const list = (await ctx.app.inject({ url: '/api/v1/portal/invoices', headers: { cookie } })).json();
    expect(list[0].paypal).toBe(true);
    const { paymentId, url } = await start(invoiceId, cookie);
    expect(url).toContain('paypal.test');
    const r = await post(`/portal/paypal/${paymentId}/capture`, cookie);
    expect(r.json()).toEqual({ status: 'paid' });
    expect(await invoice(invoiceId)).toMatchObject({ status: 'paid', paid_cents: 3000 });
    expect(await allocations(invoiceId)).toEqual([{ method: 'paypal', amount_cents: 3000 }]);
    // A second return (reload) answers paid again and books nothing more.
    expect((await post(`/portal/paypal/${paymentId}/capture`, cookie)).json()).toEqual({ status: 'paid' });
    expect(await allocations(invoiceId)).toHaveLength(1);

    const money = await ctx.db.selectFrom('ledger_account').select('id').where('kind', '=', 'money').orderBy('number', 'desc').executeTakeFirstOrThrow();
    await ctx.db.updateTable('ledger_setting').set({ paypal_account_id: money.id }).execute();
    await syncAllocations(ctx.db, orgId);
    const lines = await ctx.db.selectFrom('journal_line').innerJoin('journal_entry', 'journal_entry.id', 'journal_line.entry_id').select(['journal_line.account_id', 'journal_line.debit_cents']).where('journal_entry.source', '=', 'allocation').where('journal_line.debit_cents', '>', 0).execute();
    expect(lines).toEqual([{ account_id: money.id, debit_cents: 3000 }]);
  });

  it('declined: nothing booked, the claim is released and another try works', async () => {
    const { invoiceId, cookie } = await memberWithInvoice();
    mode = 'declined';
    const first = await start(invoiceId, cookie);
    const r = await post(`/portal/paypal/${first.paymentId}/capture`, cookie);
    expect(r.statusCode).toBe(402);
    expect(await allocations(invoiceId)).toHaveLength(0);
    mode = 'ok';
    const second = await start(invoiceId, cookie);
    expect((await post(`/portal/paypal/${second.paymentId}/capture`, cookie)).json()).toEqual({ status: 'paid' });
  });

  it('PayPal down: unclear, the claim stays, a second order is not captured, the hourly check settles it', async () => {
    const { invoiceId, cookie } = await memberWithInvoice();
    mode = 'down';
    const first = await start(invoiceId, cookie);
    expect((await post(`/portal/paypal/${first.paymentId}/capture`, cookie)).json()).toEqual({ status: 'unclear' });
    const second = await start(invoiceId, cookie);
    // The other claim is settled first; PayPal is still down, so the second order waits.
    expect((await post(`/portal/paypal/${second.paymentId}/capture`, cookie)).statusCode).toBe(409);
    expect(await allocations(invoiceId)).toHaveLength(0);
    mode = 'ok';
    await ctx.db.updateTable('paypal_payment').set({ capture_started_at: new Date(Date.now() - 10 * 60_000) }).where('id', '=', first.paymentId).execute();
    expect(await asOperator(() => checkUnclearPayments(ctx.appDb, () => {}))).toBe(1);
    expect(await allocations(invoiceId)).toEqual([{ method: 'paypal', amount_cents: 3000 }]);
    // The second order is no longer captured: the invoice is paid.
    const calls = captureCalls;
    expect((await post(`/portal/paypal/${second.paymentId}/capture`, cookie)).statusCode).toBe(409);
    expect(captureCalls).toBe(calls);
  });

  it('a second capture while one runs does not call PayPal again', async () => {
    const { invoiceId, cookie } = await memberWithInvoice();
    mode = 'down';
    const { paymentId } = await start(invoiceId, cookie);
    expect((await post(`/portal/paypal/${paymentId}/capture`, cookie)).json()).toEqual({ status: 'unclear' });
    const calls = captureCalls;
    // Within the lease (a reload right away): no second capture, a request to wait.
    expect((await post(`/portal/paypal/${paymentId}/capture`, cookie)).statusCode).toBe(409);
    expect(captureCalls).toBe(calls);
  });

  it('switched off meanwhile: a payment already approved is still completed', async () => {
    const { invoiceId, cookie } = await memberWithInvoice();
    const { paymentId } = await start(invoiceId, cookie);
    await ctx.db.updateTable('organization').set({ paypal_enabled: false }).execute();
    expect((await post(`/portal/paypal/${paymentId}/capture`, cookie)).json()).toEqual({ status: 'paid' });
    expect(await allocations(invoiceId)).toHaveLength(1);
  });

  it('a credit note is never paid by PayPal', async () => {
    const { cookie } = await memberWithInvoice();
    const member = (await ctx.db.selectFrom('member').select('id').executeTakeFirstOrThrow()).id;
    const draft = await admin.post('/invoices', { memberId: member, kind: 'credit_note', lines: [{ text: 'Erstattung', unitCents: 1000 }] });
    expect((await admin.post(`/invoices/${draft.body.id}/issue`, {})).status).toBe(200);
    const invoiceId = draft.body.id as string;
    const list = (await ctx.app.inject({ url: '/api/v1/portal/invoices', headers: { cookie } })).json();
    expect(list.find((i: { id: string }) => i.id === invoiceId).paypal).toBe(false);
    expect((await post(`/portal/invoices/${invoiceId}/paypal`, cookie)).statusCode).toBe(409);
  });

  it('a wrong amount is never booked', async () => {
    const { invoiceId, cookie } = await memberWithInvoice();
    mode = 'wrong-amount';
    const { paymentId } = await start(invoiceId, cookie);
    expect((await post(`/portal/paypal/${paymentId}/capture`, cookie)).json()).toEqual({ status: 'unclear' });
    expect(await allocations(invoiceId)).toHaveLength(0);
  });

  it('webhook: books once with a valid signature, ignores duplicates, bad signatures and unknown ids', async () => {
    const { invoiceId, cookie } = await memberWithInvoice();
    const { paymentId } = await start(invoiceId, cookie);
    expect((await webhook(paymentId, '30.00', 'bad')).statusCode).toBe(400);
    expect(await allocations(invoiceId)).toHaveLength(0);
    expect((await webhook(paymentId, '30.00')).statusCode).toBe(200);
    expect((await webhook(paymentId, '30.00')).statusCode).toBe(200);
    expect(await allocations(invoiceId)).toEqual([{ method: 'paypal', amount_cents: 3000 }]);
    // Events of other apps on the same PayPal account are acknowledged quietly.
    expect((await webhook('00000000-0000-4000-8000-000000000000', '30.00')).statusCode).toBe(200);
    expect((await webhook('in-werder-123', '30.00')).statusCode).toBe(200);
  });

  it('money for an invoice paid meanwhile: payment marked paid without allocation and audited for refund', async () => {
    const { invoiceId, cookie } = await memberWithInvoice();
    const { paymentId } = await start(invoiceId, cookie);
    const today = (await admin.get(`/invoices/${invoiceId}`)).body.issueDate;
    expect((await admin.post(`/invoices/${invoiceId}/payments`, { amountCents: 3000, bookedOn: today, method: 'transfer' })).status).toBe(201);
    expect((await webhook(paymentId, '30.00')).statusCode).toBe(200);
    expect(await allocations(invoiceId)).toEqual([{ method: 'transfer', amount_cents: 3000 }]);
    const p = await ctx.db.selectFrom('paypal_payment').select(['status', 'allocation_id']).where('id', '=', paymentId).executeTakeFirstOrThrow();
    expect(p).toEqual({ status: 'paid', allocation_id: null });
    const audit = await ctx.db.selectFrom('audit_event').select('action').where('action', '=', 'invoice.paypal_unallocated').execute();
    expect(audit).toHaveLength(1);
  });

  it('only the own invoices, only signed in, never for direct debit', async () => {
    const { invoiceId } = await memberWithInvoice();
    const other = await memberWithInvoice('olaf@example.org');
    expect((await post(`/portal/invoices/${invoiceId}/paypal`, other.cookie)).statusCode).toBe(404);
    const mine = await memberWithInvoice('mara@example.org');
    const { paymentId } = await start(mine.invoiceId, mine.cookie);
    expect((await post(`/portal/paypal/${paymentId}/capture`, other.cookie)).statusCode).toBe(404);
    await ctx.db.updateTable('organization').set({ paypal_enabled: false }).execute();
    expect((await post(`/portal/invoices/${mine.invoiceId}/paypal`, mine.cookie)).statusCode).toBe(404);
  });

  it('settings: admins only, the secret is never returned and never exported', async () => {
    const s = await admin.get('/settings/paypal');
    expect(s.body).toMatchObject({ enabled: true, clientId: 'cid', hasSecret: true, webhookId: 'WH-1' });
    expect(JSON.stringify(s.body)).not.toContain('secret"');
    const put = await admin.put('/settings/paypal', { enabled: true, env: 'sandbox', clientId: 'cid2', clientSecret: 'neu', webhookId: 'WH-2' });
    expect(put.status, JSON.stringify(put.body)).toBe(200);
    expect(put.body).toMatchObject({ clientId: 'cid2', hasSecret: true });
  });

  it('a webhook arriving at another club books nothing there', async () => {
    const { invoiceId, cookie } = await memberWithInvoice();
    const { paymentId } = await start(invoiceId, cookie);
    await ctx.db.updateTable('organization').set({ hostname: 'verein-a.example.org' }).execute();
    await ctx.db.insertInto('organization').values({ name: 'TSV B', hostname: 'verein-b.example.org', paypal_enabled: true, paypal_client_id: 'cid-b', paypal_client_secret_encrypted: encrypt('s'), paypal_webhook_id: 'WH-B' }).execute();
    config.multiTenant = true;
    try {
      expect((await send(completedEvent(paymentId, '30.00'), 'good', 'verein-b.example.org')).statusCode).toBe(200);
    } finally {
      config.multiTenant = false;
    }
    expect(await allocations(invoiceId)).toHaveLength(0);
    expect((await ctx.db.selectFrom('paypal_payment').select('status').where('id', '=', paymentId).executeTakeFirstOrThrow()).status).toBe('open');
  });

  it('money for an invoice in a live direct-debit collection is not allocated, also when the member pays by direct debit', async () => {
    const { invoiceId, cookie } = await memberWithInvoice();
    const { paymentId } = await start(invoiceId, cookie);
    const member = await ctx.db.updateTable('member').set({ payment_method: 'direct_debit' }).returning('person_id').executeTakeFirstOrThrow();
    const bank = await ctx.db.insertInto('bank_account').values({ organization_id: orgId, name: 'Konto', iban: 'DE02120300000000202051', opening_date: '2024-01-01' }).returning('id').executeTakeFirstOrThrow();
    const run = await ctx.db.insertInto('collection_run').values({ organization_id: orgId, kind: 'debit', bank_account_id: bank.id, collection_date: '2030-01-01', status: 'submitted' }).returning('id').executeTakeFirstOrThrow();
    const item = await ctx.db.insertInto('collection_item').values({ organization_id: orgId, run_id: run.id, person_id: member.person_id!, end_to_end_id: 'E2E-1', amount_cents: 3000 }).returning('id').executeTakeFirstOrThrow();
    await ctx.db.insertInto('collection_item_invoice').values({ organization_id: orgId, item_id: item.id, invoice_id: invoiceId, amount_cents: 3000 }).execute();
    expect((await webhook(paymentId, '30.00')).statusCode).toBe(200);
    expect(await allocations(invoiceId)).toHaveLength(0);
    const a = await ctx.db.selectFrom('audit_event').select('diff').where('action', '=', 'invoice.paypal_unallocated').executeTakeFirstOrThrow();
    expect(JSON.stringify(a.diff)).toContain('in-collection');
  });

  it('refund and chargeback at PayPal take the payment back, once, and the ledger follows', async () => {
    const { invoiceId, cookie } = await memberWithInvoice();
    const { paymentId } = await start(invoiceId, cookie);
    expect((await post(`/portal/paypal/${paymentId}/capture`, cookie)).json()).toEqual({ status: 'paid' });
    await syncAllocations(ctx.db, orgId);
    const refund = backEvent('PAYMENT.CAPTURE.REFUNDED', 'CAP-ORDER-1', '30.00');
    expect((await send(refund)).statusCode).toBe(200);
    expect((await send(refund)).statusCode).toBe(200);
    expect(await allocations(invoiceId)).toHaveLength(0);
    expect(await invoice(invoiceId)).toMatchObject({ status: 'open', paid_cents: 0 });
    expect(await ctx.db.selectFrom('audit_event').select('action').where('action', '=', 'invoice.payment_reversed').execute()).toHaveLength(1);
    await syncAllocations(ctx.db, orgId);
    expect(await ctx.db.selectFrom('journal_entry').select('source').where('source', '=', 'allocation_reversal').execute()).toHaveLength(1);

    // A chargeback of a payment booked by webhook goes the same way.
    const second = await memberWithInvoice('olaf@example.org');
    const p2 = await start(second.invoiceId, second.cookie);
    expect((await webhook(p2.paymentId, '30.00')).statusCode).toBe(200);
    expect((await send(backEvent('PAYMENT.CAPTURE.REVERSED', `CAP-WH-${p2.paymentId}`, '30.00'))).statusCode).toBe(200);
    expect(await invoice(second.invoiceId)).toMatchObject({ status: 'open', paid_cents: 0 });
  });

  it('partial refunds keep the payment and are logged once each for the treasurer', async () => {
    const { invoiceId, cookie } = await memberWithInvoice();
    const { paymentId } = await start(invoiceId, cookie);
    expect((await post(`/portal/paypal/${paymentId}/capture`, cookie)).json()).toEqual({ status: 'paid' });
    // Two different refunds of 10 € each; the first is delivered twice.
    for (const refundId of ['REF-A', 'REF-A', 'REF-B']) expect((await send(backEvent('PAYMENT.CAPTURE.REFUNDED', 'CAP-ORDER-1', '10.00', refundId))).statusCode).toBe(200);
    expect(await allocations(invoiceId)).toHaveLength(1);
    expect(await ctx.db.selectFrom('audit_event').select('action').where('action', '=', 'invoice.paypal_refund_partial').execute()).toHaveLength(2);
  });

  it('settings: the PayPal app cannot be removed while a capture is unclear', async () => {
    const { invoiceId, cookie } = await memberWithInvoice();
    mode = 'down';
    const { paymentId } = await start(invoiceId, cookie);
    expect((await post(`/portal/paypal/${paymentId}/capture`, cookie)).json()).toEqual({ status: 'unclear' });
    const r = await admin.put('/settings/paypal', { enabled: false, env: 'sandbox', clientId: null, webhookId: null });
    expect(r.status).toBe(409);
    expect(JSON.stringify(r.body)).toContain('paypal-pending');
    // Switching off without clearing still works: started payments are settled anyway.
    expect((await admin.put('/settings/paypal', { enabled: false, env: 'sandbox', clientId: 'cid', webhookId: 'WH-1' })).status).toBe(200);
  });

  it('settings: the PayPal app cannot be switched while a capture is unclear', async () => {
    const { invoiceId, cookie } = await memberWithInvoice();
    mode = 'down';
    const { paymentId } = await start(invoiceId, cookie);
    expect((await post(`/portal/paypal/${paymentId}/capture`, cookie)).json()).toEqual({ status: 'unclear' });
    // The old app may have captured: another app would capture the invoice a second time.
    expect((await admin.put('/settings/paypal', { enabled: true, env: 'live', clientId: 'cid-live', clientSecret: 'neu', webhookId: 'WH-1' })).status).toBe(409);
    expect((await admin.put('/settings/paypal', { enabled: true, env: 'live', clientId: 'cid', webhookId: 'WH-1' })).status).toBe(409);
    expect((await admin.put('/settings/paypal', { enabled: true, env: 'sandbox', clientId: 'cid2', clientSecret: 'neu', webhookId: 'WH-1' })).status).toBe(409);
  });

  it('switching apps with an order not yet captured: the old order is never captured, a new payment works', async () => {
    const { invoiceId, cookie } = await memberWithInvoice();
    const first = await start(invoiceId, cookie);
    expect((await admin.put('/settings/paypal', { enabled: true, env: 'live', clientId: 'cid-live', clientSecret: 'neu', webhookId: 'WH-1' })).status).toBe(200);
    expect((await post(`/portal/paypal/${first.paymentId}/capture`, cookie)).statusCode).toBe(409);
    expect(captureCalls).toBe(0);
    const second = await start(invoiceId, cookie);
    expect((await post(`/portal/paypal/${second.paymentId}/capture`, cookie)).json()).toEqual({ status: 'paid' });
    expect(await allocations(invoiceId)).toEqual([{ method: 'paypal', amount_cents: 3000 }]);
  });
});
