-- Stats go both ways: who hides theirs from friends (Settings > Privacy) doesn't see the friends'
-- ones either: streak, summary of the studies and dictionary. Nickname, picture and the challenges
-- between the two are always visible.
-- - shares_stats(user): the user shows their stats. Without a row in profile_stats nobody can see
--   anything of them yet, so it is false (the app sends the row as soon as it opens).
-- - friend_profile: new fields friend_shares and viewer_shares; `shared` is true only when both do.
-- - friend_words: new error viewer_hidden.
-- - streaks: a friend's row can be read only by who shows theirs.

create or replace function public.shares_stats(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profile_stats where user_id = p_user and share);
$$;

revoke all on function public.shares_stats(uuid) from public, anon;
grant execute on function public.shares_stats(uuid) to authenticated;

create or replace function public.friend_profile(p_friend uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  since timestamptz;
  p public.profiles;
  s public.profile_stats;
  st public.streaks;
  friend_shares boolean;
  viewer_shares boolean;
  sharing boolean;
  played integer;
  won integer;
  lost integer;
  history jsonb;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;

  select coalesce(f.accepted_at, f.created_at) into since
    from public.friendships f
   where f.status = 'accepted'
     and ((f.requester = me and f.addressee = p_friend) or (f.requester = p_friend and f.addressee = me));
  if not found then
    raise exception 'not_friends';
  end if;

  select * into p from public.profiles where id = p_friend;
  if not found then
    raise exception 'not_friends';
  end if;
  select * into s from public.profile_stats where user_id = p_friend;
  select * into st from public.streaks where user_id = p_friend;
  friend_shares := coalesce(s.share, true);
  viewer_shares := public.shares_stats(me);
  sharing := friend_shares and viewer_shares;

  -- Matches between the two that were played to the end (not withdrawn, not expired unanswered)
  select count(*), count(*) filter (where winner = me), count(*) filter (where winner = p_friend)
    into played, won, lost
    from public.challenges
   where ((challenger = me and opponent = p_friend) or (challenger = p_friend and opponent = me))
     and (status = 'finished' or (status = 'expired' and winner is not null));

  select coalesce(jsonb_agg(item order by (item ->> 'finished_at') desc), '[]'::jsonb) into history
    from (
      select jsonb_build_object(
               'id', c.id,
               'status', c.status,
               'winner', case when c.winner is null then null when c.winner = me then 'me' else 'them' end,
               'my_rounds', case when c.challenger = me then c.challenger_rounds else c.opponent_rounds end,
               'their_rounds', case when c.challenger = me then c.opponent_rounds else c.challenger_rounds end,
               'finished_at', c.finished_at
             ) as item
        from public.challenges c
       where ((c.challenger = me and c.opponent = p_friend) or (c.challenger = p_friend and c.opponent = me))
         and (c.status = 'finished' or (c.status = 'expired' and c.winner is not null))
       order by c.finished_at desc
       limit 5
    ) last_five;

  return jsonb_build_object(
    'id', p.id,
    'nickname', p.nickname,
    'avatar', p.avatar,
    'photo_path', p.photo_path,
    'friends_since', since,
    -- Both of them show their stats. The two after say who doesn't
    'shared', sharing,
    'friend_shares', friend_shares,
    'viewer_shares', viewer_shares,
    'record', jsonb_build_object('played', played, 'won', won, 'lost', lost, 'draws', played - won - lost),
    'history', history,
    'streak', case when sharing and st.user_id is not null then jsonb_build_object(
      'current', st.current_streak,
      'best', st.best_streak,
      'saves', st.saves,
      'last_training_day', st.last_training_day,
      'as_of', st.as_of
    ) end,
    'stats', case when sharing and s.user_id is not null then jsonb_build_object(
      'native_language', s.native_language,
      'languages', s.languages,
      'medals', s.medals,
      'topics', s.topics,
      'learned_words', s.learned_words,
      'updated_at', s.updated_at
    ) end
  );
end;
$$;

create or replace function public.friend_words(p_friend uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  if not exists (
    select 1 from public.friendships f
     where f.status = 'accepted'
       and ((f.requester = me and f.addressee = p_friend) or (f.addressee = me and f.requester = p_friend))
  ) then
    raise exception 'not_friends';
  end if;
  if public.stats_hidden(p_friend) then
    raise exception 'hidden';
  end if;
  -- "viewer_hidden" holds the word "hidden": older versions of the app show their message for it
  if not public.shares_stats(me) then
    raise exception 'viewer_hidden';
  end if;

  return coalesce((
    select jsonb_agg(item order by lower(item ->> 'term'))
      from (
        select jsonb_build_object(
                 'id', w.id,
                 'source', w.source,
                 'target', w.target,
                 'term', w.data ->> 'term',
                 -- Translations and notes, without examples or progress
                 'meanings', coalesce((
                   select jsonb_agg(jsonb_build_object('text', m ->> 'text', 'note', m ->> 'note'))
                     from jsonb_array_elements(case when jsonb_typeof(w.data -> 'meanings') = 'array' then w.data -> 'meanings' else '[]'::jsonb end) m
                    where jsonb_typeof(m -> 'text') = 'string'
                 ), '[]'::jsonb),
                 'topics', case when jsonb_typeof(w.data -> 'topics') = 'array' then w.data -> 'topics' else '[]'::jsonb end,
                 'partOfSpeech', w.data ->> 'partOfSpeech',
                 'level', w.data ->> 'level'
               ) as item
          from public.words w
         where w.user_id = p_friend and not w.deleted and jsonb_typeof(w.data -> 'term') = 'string'
         order by w.updated_at desc
         limit 3000
      ) last_words
  ), '[]'::jsonb);
end;
$$;

alter policy "own and friends streaks"
  on public.streaks
  using (
    user_id = (select auth.uid())
    or (
      exists (
        select 1 from public.friendships f
        where f.status = 'accepted'
          and ((f.requester = (select auth.uid()) and f.addressee = streaks.user_id)
            or (f.addressee = (select auth.uid()) and f.requester = streaks.user_id))
      )
      and not public.stats_hidden(streaks.user_id)
      and public.shares_stats((select auth.uid()))
    )
  );
