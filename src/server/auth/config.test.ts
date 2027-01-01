import { describe, expect, it } from 'vitest';
import { intEnv, readTimeouts, sessionIdleHours } from '../config.ts';

describe('intEnv', () => {
  it('returns the fallback when unset or empty', () => {
    expect(intEnv('TEST_VAR', undefined, 10, 1, 60)).toBe(10);
    expect(intEnv('TEST_VAR', '', 10, 1, 60)).toBe(10);
  });

  it('accepts whole numbers inside the bounds', () => {
    expect(intEnv('TEST_VAR', '1', 10, 1, 60)).toBe(1);
    expect(intEnv('TEST_VAR', ' 60 ', 10, 1, 60)).toBe(60);
  });

  it('rejects out-of-range or non-integer values', () => {
    expect(() => intEnv('TEST_VAR', '0', 10, 1, 60)).toThrow(/TEST_VAR muss eine ganze Zahl von 1 bis 60/);
    expect(() => intEnv('TEST_VAR', '61', 10, 1, 60)).toThrow(/TEST_VAR muss eine ganze Zahl von 1 bis 60/);
    expect(() => intEnv('TEST_VAR', '10m', 10, 1, 60)).toThrow(/TEST_VAR muss eine ganze Zahl von 1 bis 60/);
    expect(() => intEnv('TEST_VAR', '2.5', 10, 1, 60)).toThrow(/TEST_VAR muss eine ganze Zahl von 1 bis 60/);
    expect(() => intEnv('TEST_VAR', '-5', 10, 1, 60)).toThrow(/TEST_VAR muss eine ganze Zahl von 1 bis 60/);
  });
});

describe('sessionIdleHours', () => {
  it('defaults to 8 hours when unset or empty', () => {
    expect(sessionIdleHours(undefined)).toBe(8);
    expect(sessionIdleHours('')).toBe(8);
  });

  it('accepts whole hours from 1 to 2160 (90 days)', () => {
    expect(sessionIdleHours('1')).toBe(1);
    expect(sessionIdleHours('24')).toBe(24);
    expect(sessionIdleHours(' 2160 ')).toBe(2160);
  });

  it('rejects invalid values', () => {
    expect(() => sessionIdleHours('0')).toThrow(/ganze Zahl von 1 bis 2160/);
    expect(() => sessionIdleHours('-8')).toThrow(/ganze Zahl von 1 bis 2160/);
    expect(() => sessionIdleHours('8h')).toThrow(/ganze Zahl von 1 bis 2160/);
    expect(() => sessionIdleHours('8.5')).toThrow(/ganze Zahl von 1 bis 2160/);
    expect(() => sessionIdleHours('2161')).toThrow(/ganze Zahl von 1 bis 2160/);
  });
});

const timeoutCases = [
  { envName: 'SESSION_IDLE_HOURS', key: 'sessionIdleHours', fallback: 8, min: 1, max: 2160 },
  { envName: 'PORTAL_SESSION_IDLE_DAYS', key: 'portalSessionIdleDays', fallback: 30, min: 1, max: 365 },
  { envName: 'STEP_UP_MINUTES', key: 'stepUpMinutes', fallback: 10, min: 1, max: 1440 },
  { envName: 'OIDC_STEP_UP_FRESH_MINUTES', key: 'oidcStepUpFreshMinutes', fallback: 5, min: 1, max: 60 },
  { envName: 'OIDC_FLOW_MINUTES', key: 'oidcFlowMinutes', fallback: 10, min: 1, max: 60 },
  { envName: 'LOGIN_TICKET_MINUTES', key: 'loginTicketMinutes', fallback: 5, min: 1, max: 60 },
  { envName: 'PASSWORD_RESET_MINUTES', key: 'passwordResetMinutes', fallback: 60, min: 5, max: 1440 },
  { envName: 'INVITE_DAYS', key: 'inviteDays', fallback: 7, min: 1, max: 90 },
  { envName: 'PORTAL_CODE_MINUTES', key: 'portalCodeMinutes', fallback: 10, min: 1, max: 60 },
  { envName: 'WEBAUTHN_CHALLENGE_MINUTES', key: 'webauthnChallengeMinutes', fallback: 5, min: 1, max: 60 },
  { envName: 'OAUTH_CODE_MINUTES', key: 'oauthCodeMinutes', fallback: 5, min: 1, max: 60 },
] as const;

describe.each(timeoutCases)('$envName', ({ envName, key, fallback, min, max }) => {
  const pattern = new RegExp(`${envName} muss eine ganze Zahl von ${min} bis ${max}`);

  it('uses the default when unset or empty', () => {
    expect(readTimeouts({})[key]).toBe(fallback);
    expect(readTimeouts({ [envName]: '' })[key]).toBe(fallback);
  });

  it('accepts min and max bounds', () => {
    expect(readTimeouts({ [envName]: String(min) })[key]).toBe(min);
    expect(readTimeouts({ [envName]: ` ${max} ` })[key]).toBe(max);
  });

  it('rejects out-of-range and non-integer values', () => {
    expect(() => readTimeouts({ [envName]: String(min - 1) })).toThrow(pattern);
    expect(() => readTimeouts({ [envName]: String(max + 1) })).toThrow(pattern);
    expect(() => readTimeouts({ [envName]: '10m' })).toThrow(pattern);
    expect(() => readTimeouts({ [envName]: '1.5' })).toThrow(pattern);
    expect(() => readTimeouts({ [envName]: '-1' })).toThrow(pattern);
  });
});
