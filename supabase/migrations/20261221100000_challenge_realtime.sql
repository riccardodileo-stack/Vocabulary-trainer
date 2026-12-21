-- Challenges updated in real time: when a challenge changes (created, round created or played,
-- accepted, declined, left, finished, expired) the server sends a tiny message on the private
-- Realtime channel of the two players, "user:<their id>", event "challenge", with only the id
-- of the challenge. The app (hooks/useChallengeRealtime.ts) then reads it again through the
-- usual functions: no data travels on the channel.
--
-- Private channels: a user can listen only to his own topic (policy on realtime.messages).

create or replace function public.notify_challenge_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payload jsonb := jsonb_build_object('id', new.id);
begin
  perform realtime.send(v_payload, 'challenge', 'user:' || new.challenger::text, true);
  perform realtime.send(v_payload, 'challenge', 'user:' || new.opponent::text, true);
  return null;
exception when others then
  -- Realtime is a convenience: never block the change of the challenge
  return null;
end;
$$;

revoke all on function public.notify_challenge_change() from public, anon, authenticated;

drop trigger if exists challenges_notify on public.challenges;
create trigger challenges_notify
  after insert or update on public.challenges
  for each row execute function public.notify_challenge_change();

-- Each user receives only the messages of his own channel
drop policy if exists "own user channel" on realtime.messages;
create policy "own user channel" on realtime.messages
  for select to authenticated
  using (
    realtime.messages.extension = 'broadcast'
    and (select realtime.topic()) = 'user:' || (select auth.uid())::text
  );
