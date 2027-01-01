import { fileURLToPath } from 'node:url';
const env = process.env;

export function readTimeouts(source: Record<string, string | undefined>) {
  return {
    // Admin session idle timeout in hours (default 8 h, max 90 d / 2160 h).
    sessionIdleHours: sessionIdleHours(source.SESSION_IDLE_HOURS),
    // Member portal session idle timeout in days (default 30 d).
    portalSessionIdleDays: intEnv('PORTAL_SESSION_IDLE_DAYS', source.PORTAL_SESSION_IDLE_DAYS, 30, 1, 365),
    // Step-up confirmation validity for critical actions, in minutes (default 10 min).
    stepUpMinutes: intEnv('STEP_UP_MINUTES', source.STEP_UP_MINUTES, 10, 1, 1440),
    // Maximum age of an OIDC re-authentication accepted as step-up, in minutes (default 5 min).
    oidcStepUpFreshMinutes: intEnv('OIDC_STEP_UP_FRESH_MINUTES', source.OIDC_STEP_UP_FRESH_MINUTES, 5, 1, 60),
    // Lifetime of an in-progress OIDC sign-in flow cookie, in minutes (default 10 min).
    oidcFlowMinutes: intEnv('OIDC_FLOW_MINUTES', source.OIDC_FLOW_MINUTES, 10, 1, 60),
    // Lifetime of the intermediate login ticket between password and second factor, in minutes (default 5 min).
    loginTicketMinutes: intEnv('LOGIN_TICKET_MINUTES', source.LOGIN_TICKET_MINUTES, 5, 1, 60),
    // Lifetime of a password reset e-mail link, in minutes (default 60 min).
    passwordResetMinutes: intEnv('PASSWORD_RESET_MINUTES', source.PASSWORD_RESET_MINUTES, 60, 5, 1440),
    // Lifetime of a user invitation link, in days (default 7 d).
    inviteDays: intEnv('INVITE_DAYS', source.INVITE_DAYS, 7, 1, 90),
    // Lifetime of a one-time member portal login code, in minutes (default 10 min).
    portalCodeMinutes: intEnv('PORTAL_CODE_MINUTES', source.PORTAL_CODE_MINUTES, 10, 1, 60),
    // Lifetime of a WebAuthn/Passkey challenge, in minutes (default 5 min).
    webauthnChallengeMinutes: intEnv('WEBAUTHN_CHALLENGE_MINUTES', source.WEBAUTHN_CHALLENGE_MINUTES, 5, 1, 60),
    // Lifetime of an OAuth authorization code for MCP agents, in minutes (default 5 min).
    oauthCodeMinutes: intEnv('OAUTH_CODE_MINUTES', source.OAUTH_CODE_MINUTES, 5, 1, 60),
  };
}

export const config = {
  port: Number(env.PORT ?? 3300),
  /** API requests per minute and client address (one office behind one address shares it) */
  rateLimitPerMinute: Math.max(Number(env.RATE_LIMIT_PER_MINUTE ?? 600) || 600, 60),
  databaseUrl: env.DATABASE_URL ?? 'postgres://openverein:openverein@localhost:54329/openverein',
  cookieSecure: env.COOKIE_SECURE === 'true',
  ...readTimeouts(env),
  // Comma-separated proxy addresses/CIDRs whose X-Forwarded-For is trusted (e.g. "127.0.0.1,172.16.0.0/12").
  // Empty = trust no proxy, so clients cannot pick their own rate-limit key.
  trustProxy: (env.TRUST_PROXY ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  demoMode: env.DEMO_MODE === 'true',
  // Hours between demo resets; 0 = never. Capped at 24 days (setInterval's limit).
  demoResetHours: demoResetHours(env.DEMO_RESET_HOURS),
  // Public address of this installation, used in links inside e-mails.
  publicUrl: (env.PUBLIC_URL ?? `http://localhost:${env.PORT ?? 3300}`).replace(/\/$/, ''),
  // Uploaded files, stored by SHA-256 (content-addressed). Mount a volume here in production.
  filesDir: env.FILES_DIR ?? 'data/files',
  smtpUrl: env.SMTP_URL ?? 'smtp://localhost:11025',
  mailFrom: env.MAIL_FROM ?? 'OpenVerein <verein@example.org>',
  // shortcut: a fixed development key when DATA_KEY is unset outside production; set a real one for any club data.
  dataKey: env.DATA_KEY || (env.NODE_ENV === 'production' ? '' : 'b3BlbnZlcmVpbi1kZXZlbG9wbWVudC1rZXktbm90LXNlY3JldA=='),
  // Webhooks to private addresses or plain http: only for development and tests (SSRF guard).
  webhooksAllowPrivate: env.WEBHOOKS_ALLOW_PRIVATE === 'true',
  webDist: env.WEB_DIST ?? fileURLToPath(new URL('../../dist/web', import.meta.url)),
  /** Managed hosting: several clubs, each under its own host name; clubs are created through the operator API. */
  multiTenant: env.MULTI_TENANT === 'true',
  /** Secret for the operator API (header X-Operator-Token), at least 32 characters; only used with MULTI_TENANT. */
  operatorToken: env.OPERATOR_TOKEN ?? '',
  /** OIDC issuers over plain http: only for development and tests. */
  oidcAllowHttp: env.OIDC_ALLOW_HTTP === 'true',
  /** OIDC issuers (and the endpoints they name) in private networks: only for development and tests. */
  oidcAllowPrivate: env.OIDC_ALLOW_PRIVATE === 'true',
  /** PayPal API base instead of api-m.(sandbox.)paypal.com: only for tests (a local stand-in); never a club setting. */
  paypalApiBase: env.PAYPAL_API_BASE || null as string | null,
  /**
   * Count an OIDC sign-in as the second factor when the ID token proves MFA (#140): `amr` holds a value from oidcMfaAmr
   * (default `mfa`; never a combination of methods, RFC 8176) or `acr` is one of oidcMfaAcr.
   * Off by default; only for one provider the operator controls (refused with MULTI_TENANT, where clubs set their own).
   */
  oidcTrustMfa: env.OIDC_TRUST_MFA === 'true',
  /** The only issuer (exactly the `iss` of its ID tokens) whose MFA counts; a club admin can configure any provider. */
  oidcTrustMfaIssuer: env.OIDC_TRUST_MFA_ISSUER || null as string | null,
  oidcMfaAmr: (env.OIDC_MFA_AMR || 'mfa').split(',').map((s) => s.trim()).filter(Boolean),
  oidcMfaAcr: (env.OIDC_MFA_ACR ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  /** Managed hosting: the most mails per minute any one club may send through the shared server. */
  mailPerMinuteMax: Number(env.MAIL_PER_MINUTE_MAX ?? 60),
  /** The full export is built in memory: stored files above this many MB refuse it instead of exhausting the server. */
  fullExportMaxMb: Number(env.FULL_EXPORT_MAX_MB ?? 500),
};
if (config.multiTenant && config.operatorToken.length < 32) throw new Error('MULTI_TENANT=true braucht OPERATOR_TOKEN mit mindestens 32 Zeichen.');
if (config.multiTenant && config.oidcTrustMfa) throw new Error('OIDC_TRUST_MFA gilt nur für einen Verein: Mit MULTI_TENANT richtet jeder Verein seinen eigenen Anbieter ein.');
if (config.oidcTrustMfa && !config.oidcTrustMfaIssuer) throw new Error('OIDC_TRUST_MFA=true braucht OIDC_TRUST_MFA_ISSUER: der Issuer Deines Identitätsanbieters, genau wie im ID-Token (iss). Nur seine MFA zählt.');
if (config.multiTenant && config.demoMode) throw new Error('DEMO_MODE und MULTI_TENANT schließen sich aus.');

/** Whole hours between demo resets, 0 to switch them off; anything else stops the start (a typo must not mean "never"). */
export function demoResetHours(v: string | undefined) {
  if (v === undefined || v === '') return 24;
  if (!/^\d+$/.test(v.trim()) || Number(v) > 24 * 24) throw new Error(`DEMO_RESET_HOURS muss eine ganze Zahl von 0 bis 576 sein, nicht „${v}“.`);
  return Number(v);
}

/** Parses a bounded whole-number environment variable; anything else stops the start so a typo cannot silently change a timeout. */
export function intEnv(name: string, v: string | undefined, fallback: number, min: number, max: number) {
  if (v === undefined || v === '') return fallback;
  const trimmed = v.trim();
  const n = Number(trimmed);
  if (!/^\d+$/.test(trimmed) || n < min || n > max) throw new Error(`${name} muss eine ganze Zahl von ${min} bis ${max} sein, nicht „${v}“.`);
  return n;
}

/** Whole hours before an idle admin session expires (1 h to 90 days / 2160 h, default 8 h); anything else stops the start. */
export function sessionIdleHours(v: string | undefined) {
  return intEnv('SESSION_IDLE_HOURS', v, 8, 1, 90 * 24);
}
