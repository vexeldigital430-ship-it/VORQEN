create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 5000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  constraint messages_no_self_send check (sender_id <> recipient_id)
);

alter table public.messages enable row level security;

revoke all on table public.messages from anon, authenticated;
grant select, insert on table public.messages to authenticated;
grant update (read_at) on table public.messages to authenticated;

drop policy if exists "participants read messages" on public.messages;
create policy "participants read messages" on public.messages
  for select to authenticated
  using ((select auth.uid()) = sender_id or (select auth.uid()) = recipient_id);

drop policy if exists "sender creates own messages" on public.messages;
create policy "sender creates own messages" on public.messages
  for insert to authenticated
  with check ((select auth.uid()) = sender_id and sender_id <> recipient_id);

drop policy if exists "recipient marks messages read" on public.messages;
create policy "recipient marks messages read" on public.messages
  for update to authenticated
  using ((select auth.uid()) = recipient_id)
  with check ((select auth.uid()) = recipient_id);

create index if not exists messages_sender_recipient_created_idx
  on public.messages (sender_id, recipient_id, created_at desc);
create index if not exists messages_recipient_sender_created_idx
  on public.messages (recipient_id, sender_id, created_at desc);
