-- anmeldung-haertung (Codex review): a provider-MFA session remembers the trusted issuer it rests on. The start ends
-- every such session whose issuer differs from the current OIDC_TRUST_MFA_ISSUER; sessions from before this change
-- name none and end right here.
alter table session add column mfa_oidc_issuer text;
delete from session where mfa_oidc;
