create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 username text unique check (username ~ '^[a-z0-9_.]{3,24}$'),
 full_name text not null default '' check (char_length(full_name)<=80),
 bio text not null default '' check (char_length(bio)<=150),
 avatar_url text,
 website text not null default '' check (char_length(website)<=250),
 created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "Read profiles" on public.profiles for select to authenticated using (true);
create policy "Insert own profile" on public.profiles for insert to authenticated with check (auth.uid()=id);
create policy "Update own profile" on public.profiles for update to authenticated using (auth.uid()=id) with check (auth.uid()=id);
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('avatars','avatars',true,5242880,array['image/jpeg','image/png','image/webp']) on conflict (id) do nothing;
create policy "Upload own avatar" on storage.objects for insert to authenticated with check (bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "Update own avatar" on storage.objects for update to authenticated using (bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text) with check (bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "Read avatars" on storage.objects for select using (bucket_id='avatars');
