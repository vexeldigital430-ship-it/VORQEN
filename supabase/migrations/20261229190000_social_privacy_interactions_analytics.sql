-- VORQEN social privacy, story interactions, watch analytics and notifications
alter table public.profiles add column if not exists is_private boolean not null default false;

create table if not exists public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint user_blocks_no_self check (blocker_id <> blocked_id)
);
create table if not exists public.user_mutes (
  muter_id uuid not null references public.profiles(id) on delete cascade,
  muted_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (muter_id, muted_id),
  constraint user_mutes_no_self check (muter_id <> muted_id)
);
create table if not exists public.follow_requests (
  requester_id uuid not null references public.profiles(id) on delete cascade,
  target_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (requester_id, target_id),
  constraint follow_requests_no_self check (requester_id <> target_id)
);
create table if not exists public.story_reactions (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reaction_type text not null default 'like' check (reaction_type in ('like','love','laugh','fire')),
  created_at timestamptz not null default now(),
  unique (story_id,user_id)
);
create table if not exists public.story_replies (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create table if not exists public.post_views (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  watched_seconds integer not null default 0 check (watched_seconds between 0 and 86400),
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  unique (post_id,viewer_id)
);

create index if not exists user_blocks_blocked_idx on public.user_blocks(blocked_id);
create index if not exists user_mutes_muted_idx on public.user_mutes(muted_id);
create index if not exists follow_requests_target_idx on public.follow_requests(target_id,status,created_at desc);
create index if not exists story_reactions_story_idx on public.story_reactions(story_id);
create index if not exists story_replies_story_idx on public.story_replies(story_id,created_at);
create index if not exists post_views_post_idx on public.post_views(post_id,created_at desc);

alter table public.user_blocks enable row level security;
alter table public.user_mutes enable row level security;
alter table public.follow_requests enable row level security;
alter table public.story_reactions enable row level security;
alter table public.story_replies enable row level security;
alter table public.post_views enable row level security;

drop policy if exists "profiles are public" on public.profiles;
drop policy if exists "profiles visible by privacy and blocks" on public.profiles;
create policy "profiles visible by privacy and blocks" on public.profiles
for select to anon, authenticated
using (
  not exists (
    select 1 from public.user_blocks b
    where (b.blocker_id = (select auth.uid()) and b.blocked_id = profiles.id)
       or (b.blocker_id = profiles.id and b.blocked_id = (select auth.uid()))
  )
);

drop policy if exists "public posts readable" on public.posts;
drop policy if exists "public posts readable with privacy and blocks" on public.posts;
drop policy if exists "public posts readable with privacy blocks and mutes" on public.posts;
create policy "public posts readable with privacy blocks and mutes" on public.posts
for select to anon, authenticated
using (
  public.is_vorqen_admin() or (
    visibility = 'public'
    and exists (
      select 1 from public.profiles p
      where p.id = posts.author_id
        and (not p.is_private or p.id = (select auth.uid())
          or exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.following_id = p.id))
    )
    and not exists (
      select 1 from public.user_blocks b
      where (b.blocker_id = (select auth.uid()) and b.blocked_id = posts.author_id)
         or (b.blocker_id = posts.author_id and b.blocked_id = (select auth.uid()))
    )
    and not exists (
      select 1 from public.user_mutes m
      where m.muter_id = (select auth.uid()) and m.muted_id = posts.author_id
    )
  )
);

drop policy if exists "active stories readable" on public.stories;
drop policy if exists "active stories readable with privacy blocks and mutes" on public.stories;
create policy "active stories readable with privacy blocks and mutes" on public.stories
for select to anon, authenticated
using (
  public.is_vorqen_admin() or (
    expires_at > now()
    and exists (
      select 1 from public.profiles p
      where p.id = stories.user_id
        and (not p.is_private or p.id = (select auth.uid())
          or exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.following_id = p.id))
    )
    and not exists (
      select 1 from public.user_blocks b
      where (b.blocker_id = (select auth.uid()) and b.blocked_id = stories.user_id)
         or (b.blocker_id = stories.user_id and b.blocked_id = (select auth.uid()))
    )
    and not exists (
      select 1 from public.user_mutes m
      where m.muter_id = (select auth.uid()) and m.muted_id = stories.user_id
    )
  )
);

drop policy if exists "users read own block relationships" on public.user_blocks;
create policy "users read own block relationships" on public.user_blocks
for select to authenticated using (blocker_id = (select auth.uid()) or blocked_id = (select auth.uid()));
drop policy if exists "users create own blocks" on public.user_blocks;
create policy "users create own blocks" on public.user_blocks
for insert to authenticated with check (blocker_id = (select auth.uid()) and blocker_id <> blocked_id);
drop policy if exists "users remove own blocks" on public.user_blocks;
create policy "users remove own blocks" on public.user_blocks
for delete to authenticated using (blocker_id = (select auth.uid()));

drop policy if exists "users read own mutes" on public.user_mutes;
create policy "users read own mutes" on public.user_mutes
for select to authenticated using (muter_id = (select auth.uid()));
drop policy if exists "users create own mutes" on public.user_mutes;
create policy "users create own mutes" on public.user_mutes
for insert to authenticated with check (muter_id = (select auth.uid()) and muter_id <> muted_id);
drop policy if exists "users remove own mutes" on public.user_mutes;
create policy "users remove own mutes" on public.user_mutes
for delete to authenticated using (muter_id = (select auth.uid()));

drop policy if exists "participants read follow requests" on public.follow_requests;
create policy "participants read follow requests" on public.follow_requests
for select to authenticated using (requester_id = (select auth.uid()) or target_id = (select auth.uid()));
drop policy if exists "users send follow requests" on public.follow_requests;
create policy "users send follow requests" on public.follow_requests
for insert to authenticated with check (requester_id = (select auth.uid()) and requester_id <> target_id and status = 'pending');
drop policy if exists "targets decide follow requests" on public.follow_requests;
create policy "targets decide follow requests" on public.follow_requests
for update to authenticated using (target_id = (select auth.uid())) with check (target_id = (select auth.uid()) and status in ('accepted','rejected'));
drop policy if exists "participants cancel follow requests" on public.follow_requests;
create policy "participants cancel follow requests" on public.follow_requests
for delete to authenticated using (requester_id = (select auth.uid()) or target_id = (select auth.uid()));

drop policy if exists "active story reactions readable" on public.story_reactions;
create policy "active story reactions readable" on public.story_reactions
for select to anon, authenticated using (exists (select 1 from public.stories s where s.id = story_id and s.expires_at > now()));
drop policy if exists "users react to active stories" on public.story_reactions;
create policy "users react to active stories" on public.story_reactions
for insert to authenticated with check (user_id = (select auth.uid()) and exists (select 1 from public.stories s where s.id = story_id and s.expires_at > now()));
drop policy if exists "users remove own story reactions" on public.story_reactions;
create policy "users remove own story reactions" on public.story_reactions
for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists "story participants read replies" on public.story_replies;
create policy "story participants read replies" on public.story_replies
for select to authenticated using (
  sender_id = (select auth.uid()) or exists (select 1 from public.stories s where s.id = story_id and s.user_id = (select auth.uid()))
);
drop policy if exists "users reply to active stories" on public.story_replies;
create policy "users reply to active stories" on public.story_replies
for insert to authenticated with check (
  sender_id = (select auth.uid()) and exists (select 1 from public.stories s where s.id = story_id and s.expires_at > now() and s.user_id <> (select auth.uid()))
);
drop policy if exists "senders delete own story replies" on public.story_replies;
create policy "senders delete own story replies" on public.story_replies
for delete to authenticated using (sender_id = (select auth.uid()));

drop policy if exists "viewers and authors read post views" on public.post_views;
create policy "viewers and authors read post views" on public.post_views
for select to authenticated using (
  viewer_id = (select auth.uid()) or exists (select 1 from public.posts p where p.id = post_id and p.author_id = (select auth.uid()))
);
drop policy if exists "admins read post analytics" on public.post_views;
create policy "admins read post analytics" on public.post_views
for select to authenticated using ((select public.is_vorqen_admin()));
drop policy if exists "users record post views" on public.post_views;
create policy "users record post views" on public.post_views
for insert to authenticated with check (
  viewer_id = (select auth.uid()) and exists (select 1 from public.posts p where p.id = post_id and p.author_id <> (select auth.uid()))
);
drop policy if exists "viewers update own post analytics" on public.post_views;
create policy "viewers update own post analytics" on public.post_views
for update to authenticated using (viewer_id = (select auth.uid()))
with check (viewer_id = (select auth.uid()));

grant select, insert, delete on public.user_blocks to authenticated;
grant select, insert, delete on public.user_mutes to authenticated;
grant select, insert, update, delete on public.follow_requests to authenticated;
revoke update on public.follow_requests from authenticated;
grant update (status,updated_at) on public.follow_requests to authenticated;
grant select, insert, delete on public.story_reactions to authenticated;
grant select on public.story_reactions to anon;
grant select, insert, delete on public.story_replies to authenticated;
grant select, insert on public.post_views to authenticated;
revoke update on public.post_views from authenticated;
grant update (watched_seconds,completed) on public.post_views to authenticated;
grant update (is_private) on public.profiles to authenticated;

drop policy if exists "participants read messages" on public.messages;
drop policy if exists "participants read unblocked messages" on public.messages;
create policy "participants read unblocked messages" on public.messages
for select to authenticated using (
  (sender_id=(select auth.uid()) or recipient_id=(select auth.uid()))
  and not exists (
    select 1 from public.user_blocks b
    where (b.blocker_id=sender_id and b.blocked_id=recipient_id)
       or (b.blocker_id=recipient_id and b.blocked_id=sender_id)
  )
);
drop policy if exists "sender creates own messages" on public.messages;
drop policy if exists "sender creates messages without blocks" on public.messages;
create policy "sender creates messages without blocks" on public.messages
for insert to authenticated with check (
  sender_id=(select auth.uid()) and sender_id<>recipient_id
  and not exists (
    select 1 from public.user_blocks b
    where (b.blocker_id=sender_id and b.blocked_id=recipient_id)
       or (b.blocker_id=recipient_id and b.blocked_id=sender_id)
  )
);

drop policy if exists "public comments readable" on public.comments;
drop policy if exists "comments readable with post access and blocks" on public.comments;
create policy "comments readable with post access and blocks" on public.comments
for select to anon,authenticated using (
  exists (select 1 from public.posts p where p.id=comments.post_id)
  and not exists (
    select 1 from public.user_blocks b
    where (b.blocker_id=(select auth.uid()) and b.blocked_id=comments.author_id)
       or (b.blocker_id=comments.author_id and b.blocked_id=(select auth.uid()))
  )
);

drop policy if exists "reactions readable" on public.reactions;
drop policy if exists "reactions readable with post access and blocks" on public.reactions;
create policy "reactions readable with post access and blocks" on public.reactions
for select to anon,authenticated using (
  exists (select 1 from public.posts p where p.id=reactions.post_id)
  and not exists (
    select 1 from public.user_blocks b
    where (b.blocker_id=(select auth.uid()) and b.blocked_id=reactions.user_id)
       or (b.blocker_id=reactions.user_id and b.blocked_id=(select auth.uid()))
  )
);

create schema if not exists private;
create or replace function private.notify_story_reply()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications(user_id,actor_id,kind,title,body,target_url)
  select s.user_id,new.sender_id,'story_reply','رد جديد على قصتك',left(new.body,160),'/stories/replies'
  from public.stories s where s.id=new.story_id and s.user_id<>new.sender_id;
  return new;
end;
$$;
create or replace function private.notify_new_follow()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications(user_id,actor_id,kind,title,body,target_url)
  values(new.following_id,new.follower_id,'new_follow','متابع جديد','بدأ حساب بمتابعتك.','/notifications');
  return new;
end;
$$;
create or replace function private.notify_follow_request()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications(user_id,actor_id,kind,title,body,target_url)
  values(new.target_id,new.requester_id,'follow_request','طلب متابعة جديد','يرغب حساب في متابعة حسابك الخاص.','/settings');
  return new;
end;
$$;
create or replace function private.notify_post_reaction()
returns trigger language plpgsql security definer set search_path = '' as $$
declare post_owner uuid;
begin
  select author_id into post_owner from public.posts where id=new.post_id;
  if post_owner is not null and post_owner<>new.user_id then
    insert into public.notifications(user_id,actor_id,kind,title,body,target_url)
    values(post_owner,new.user_id,'post_reaction','تفاعل جديد','تفاعل شخص مع منشورك.','/?post='||new.post_id::text);
  end if;
  return new;
end;
$$;
create or replace function private.apply_accepted_follow_request()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status='accepted' and old.status is distinct from 'accepted' then
    insert into public.follows(follower_id,following_id)
    values(new.requester_id,new.target_id)
    on conflict (follower_id,following_id) do nothing;
  end if;
  return new;
end;
$$;

create or replace function private.notify_new_message()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications(user_id,actor_id,kind,title,body,target_url)
  values(new.recipient_id,new.sender_id,'new_message','رسالة جديدة',left(new.body,160),'/messages');
  return new;
end;
$$;

create or replace function private.notify_post_comment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare post_owner uuid;
begin
  select author_id into post_owner from public.posts where id=new.post_id;
  if post_owner is not null and post_owner<>new.author_id then
    insert into public.notifications(user_id,actor_id,kind,title,body,target_url)
    values(post_owner,new.author_id,'post_comment','تعليق جديد',left(new.body,160),'/?post='||new.post_id::text);
  end if;
  return new;
end;
$$;

revoke all on function private.notify_story_reply() from public,anon,authenticated;
revoke all on function private.notify_new_follow() from public,anon,authenticated;
revoke all on function private.notify_follow_request() from public,anon,authenticated;
revoke all on function private.notify_post_reaction() from public,anon,authenticated;
revoke all on function private.notify_post_comment() from public,anon,authenticated;
revoke all on function private.notify_new_message() from public,anon,authenticated;
revoke all on function private.apply_accepted_follow_request() from public,anon,authenticated;

drop trigger if exists trg_notify_story_reply on public.story_replies;
create trigger trg_notify_story_reply after insert on public.story_replies for each row execute function private.notify_story_reply();
drop trigger if exists trg_notify_new_follow on public.follows;
create trigger trg_notify_new_follow after insert on public.follows for each row execute function private.notify_new_follow();
drop trigger if exists trg_notify_follow_request on public.follow_requests;
create trigger trg_notify_follow_request after insert on public.follow_requests for each row execute function private.notify_follow_request();
drop trigger if exists trg_notify_post_reaction on public.reactions;
create trigger trg_notify_post_reaction after insert on public.reactions for each row execute function private.notify_post_reaction();
drop trigger if exists trg_notify_post_comment on public.comments;
create trigger trg_notify_post_comment after insert on public.comments for each row execute function private.notify_post_comment();

drop trigger if exists trg_notify_new_message on public.messages;
create trigger trg_notify_new_message after insert on public.messages for each row execute function private.notify_new_message();

drop trigger if exists trg_apply_accepted_follow_request on public.follow_requests;
create trigger trg_apply_accepted_follow_request after update of status on public.follow_requests for each row execute function private.apply_accepted_follow_request();

drop policy if exists "admins delete stories" on public.stories;
create policy "admins delete stories" on public.stories
for delete to authenticated using ((select public.is_vorqen_admin()));
drop policy if exists "admins delete story media" on storage.objects;
create policy "admins delete story media" on storage.objects
for delete to authenticated using (bucket_id='story-media' and (select public.is_vorqen_admin()));
