## MODIFIED Requirements

### Requirement: Rate limiting and lockout
The system SHALL rate-limit authentication endpoints per account and per IP and SHALL apply progressive lockout after 5 failed attempts, without any third-party captcha. A rate-limited answer SHALL say how long to wait in seconds or minutes. Requesting a member sign-in code SHALL be limited per IP within a window of one minute; the limits on verifying codes SHALL stay unchanged.

#### Scenario: Progressive backoff
- **WHEN** an account has 5 failed logins in a row
- **THEN** further attempts are delayed with increasing wait times

#### Scenario: Too many code requests
- **WHEN** a member requests sign-in codes more than 10 times within a minute from one IP
- **THEN** the answer says to wait at most one minute, with the wait in seconds
