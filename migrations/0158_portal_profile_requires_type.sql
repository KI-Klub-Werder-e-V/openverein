-- Preserve the effective legacy switch for clubs with types, including the old profile fallback.
update organization
set portal_features = portal_features || jsonb_build_object('profilePage',
  profile_types <> '[]'::jsonb and coalesce((portal_features->>'profilePage')::boolean, (portal_features->>'profile')::boolean, true))
where profile_types = '[]'::jsonb or not (portal_features ? 'profilePage');

alter table organization add constraint organization_profile_page_requires_type
  check (profile_types <> '[]'::jsonb or not (portal_features @> '{"profilePage":true}'::jsonb));

-- Directory opt-out applies independently of the public profile and its approval.
alter table member add column directory_hidden boolean not null default false;
