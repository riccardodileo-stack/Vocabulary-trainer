-- Deleting the account deletes everything personal, feedback included.
--
-- Before: the profile, words, friendships, streak, stats, tokens and challenges were already
-- deleted (on delete cascade from auth.users) and the app removed the profile photos; the
-- feedback stayed with the nickname written in it and its screenshot in the "feedback" bucket.
-- Now: the app also removes the user's screenshots (it may list and delete its own folder of
-- the bucket), and delete_my_account makes the feedback anonymous (no nickname, no
-- screenshot): the texts and the rating stay for the team, without who sent them.

create policy "feedback: owner lists"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'feedback' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "feedback: owner deletes"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'feedback' and (storage.foldername(name))[1] = (select auth.uid())::text);

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not_signed_in';
  end if;
  -- The feedback stays, anonymous (user_id becomes null with the account)
  update public.feedback set nickname = null, screenshot_path = null where user_id = auth.uid();
  delete from auth.users where id = auth.uid();
end;
$$;
