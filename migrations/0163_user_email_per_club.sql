-- The same person may have an access in several clubs (managed hosting); each is its own account.
drop index app_user_email_key;
create unique index app_user_email_key on app_user (organization_id, lower(email));
