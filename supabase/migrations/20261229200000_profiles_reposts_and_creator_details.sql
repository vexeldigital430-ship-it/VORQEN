-- Creator profile details and native repost records for VORQEN
alter table public.profiles
  add column if not exists pronouns text,
  add column if not exists category text,
  add column if not exists contact_email text,
  add column if not exists contact_phone text,
  add column if not exists social_links jsonb not null default '{}'::jsonb,
  add column if not exists pinned_post_id uuid references public.posts(id) on delete set null;

create table if not exists public.reposts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  caption text check (caption is null or char_length(caption) <= 500),
  created_at timestamptz not null default now(),
  unique (user_id, post_id)
);
create index if not exists reposts_post_idx on public.reposts(post_id, created_at desc);
create index if not exists reposts_user_idx on public.reposts(user_id, created_at desc);
alter table public.reposts enable row level security;

drop policy if exists "reposts readable with source post" on public.reposts;
create policy "reposts readable with source post" on public.reposts
for select to anon, authenticated using (
  exists (select 1 from public.posts p where p.id = reposts.post_id and p.visibility = 'public'
    and (not exists (select 1 from public.profiles pr where pr.id = p.author_id and pr.is_private)
      or exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.following_id = p.author_id)
      or p.author_id = (select auth.uid())))
  and not exists (select 1 from public.user_blocks b
    where (b.blocker_id = (select auth.uid()) and b.blocked_id = reposts.user_id)
       or (b.blocker_id = reposts.user_id and b.blocked_id = (select auth.uid())))
);
drop policy if exists "users create own reposts" on public.reposts;
create policy "users create own reposts" on public.reposts
for insert to authenticated with check (user_id = (select auth.uid())
  and exists (select 1 from public.posts p where p.id = post_id and p.visibility = 'public'));
drop policy if exists "users delete own reposts" on public.reposts;
create policy "users delete own reposts" on public.reposts
for delete to authenticated using (user_id = (select auth.uid()));
grant select on public.reposts to anon, authenticated;
grant insert, delete on public.reposts to authenticated;
