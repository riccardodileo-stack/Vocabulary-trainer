-- Automatic cleanup, every night (pg_cron at 03:17 UTC, which calls the Edge Function cleanup):
-- 1. Guest accounts with no activity for a month are deleted with everything they have
--    (profile, words, friends, streak, challenges; feedback stays, anonymous). Activity = the
--    last sign-in or the last time the app refreshed its session (every opening of the app).
-- 2. Files nobody points to any more are deleted from Storage: profile photos replaced, removed
--    by the team or left by a deleted account (bucket avatars), screenshots of deleted or
--    anonymised feedback (bucket feedback). Only files older than a day (an upload in progress
--    is not touched). The database can't delete files itself: the function does it.

create or replace function public.cleanup_guests()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  gone uuid[];
begin
  select coalesce(array_agg(u.id), '{}') into gone
    from auth.users u
   where u.is_anonymous
     and greatest(
           u.created_at,
           coalesce(u.last_sign_in_at, u.created_at),
           coalesce((select max(greatest(s.updated_at, coalesce(s.refreshed_at, s.updated_at)))
                       from auth.sessions s where s.user_id = u.id), u.created_at)
         ) < now() - interval '1 month';
  if cardinality(gone) = 0 then
    return 0;
  end if;
  update public.feedback set nickname = null, screenshot_path = null where user_id = any (gone);
  delete from auth.users where id = any (gone);
  return cardinality(gone);
end;
$$;
revoke all on function public.cleanup_guests() from public, anon, authenticated;
grant execute on function public.cleanup_guests() to service_role;

create or replace function public.orphan_files(p_limit integer default 1000)
returns table (bucket text, path text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.bucket_id, o.name
    from storage.objects o
   where o.created_at < now() - interval '1 day'
     and (
       (o.bucket_id = 'avatars' and not exists (select 1 from public.profiles p where p.photo_path = o.name))
       or (o.bucket_id = 'feedback' and not exists (select 1 from public.feedback f where f.screenshot_path = o.name))
     )
   order by o.created_at
   limit p_limit;
$$;
revoke all on function public.orphan_files(integer) from public, anon, authenticated;
grant execute on function public.orphan_files(integer) to service_role;

-- The nightly call (pg_net), with a secret kept in Vault ('cleanup_secret', the same value as
-- the function's CLEANUP_SECRET): the function is public, but does nothing without it.
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'nightly-cleanup',
  '17 3 * * *',
  $cron$
  select net.http_post(
    url := 'https://siwureexhbcmfznposll.supabase.co/functions/v1/cleanup',
    headers := jsonb_build_object(
      'content-type', 'application/json',
      'x-cleanup-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cleanup_secret')
    ),
    body := '{}'::jsonb
  );
  $cron$
);
