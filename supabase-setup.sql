create table if not exists public.posts (
  id text primary key,
  text text not null default '',
  image_url text,
  author_name text not null default 'マイページ',
  created_at timestamptz not null default now(),
  liked boolean not null default false,
  likes integer not null default 0,
  replies jsonb not null default '[]'::jsonb
);

create table if not exists public.profiles (
  id text primary key,
  name text not null,
  handle text not null,
  avatar_url text,
  cover_url text
);

alter table public.posts enable row level security;
alter table public.profiles enable row level security;

grant select, insert, update, delete on public.posts to anon, authenticated;
grant select, insert, update on public.profiles to anon, authenticated;

drop policy if exists "Public read posts" on public.posts;
create policy "Public read posts" on public.posts for select using (true);
drop policy if exists "Public insert posts" on public.posts;
create policy "Public insert posts" on public.posts for insert with check (true);
drop policy if exists "Public update posts" on public.posts;
create policy "Public update posts" on public.posts for update using (true) with check (true);
drop policy if exists "Public delete posts" on public.posts;
create policy "Public delete posts" on public.posts for delete using (true);

drop policy if exists "Public read profiles" on public.profiles;
create policy "Public read profiles" on public.profiles for select using (true);
drop policy if exists "Public upsert profiles" on public.profiles;
create policy "Public upsert profiles" on public.profiles for insert with check (true);
drop policy if exists "Public update profiles" on public.profiles;
create policy "Public update profiles" on public.profiles for update using (true) with check (true);

insert into storage.buckets (id, name, public)
values ('mori-images', 'mori-images', true)
on conflict (id) do update set public = true;

drop policy if exists "Public read mori images" on storage.objects;
create policy "Public read mori images" on storage.objects
for select using (bucket_id = 'mori-images');

drop policy if exists "Public upload mori images" on storage.objects;
create policy "Public upload mori images" on storage.objects
for insert with check (bucket_id = 'mori-images');
