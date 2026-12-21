-- V9 additive messaging migration. Existing V8 direct text messages are untouched.
create table public.social_v9_groups (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references public.profiles(id) on delete cascade,
 name text not null check (char_length(trim(name)) between 1 and 60),
 created_at timestamptz not null default now()
);
create table public.social_v9_group_members (
 group_id uuid not null references public.social_v9_groups(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 joined_at timestamptz not null default now(),
 primary key(group_id,user_id)
);
create index social_v9_members_user on public.social_v9_group_members(user_id,group_id);
create table public.social_v9_chat_messages (
 id uuid primary key default gen_random_uuid(),
 group_id uuid references public.social_v9_groups(id) on delete cascade,
 sender_id uuid not null references public.profiles(id) on delete cascade,
 receiver_id uuid references public.profiles(id) on delete cascade,
 body text,
 audio_path text unique,
 created_at timestamptz not null default now(),
 check ((group_id is null) <> (receiver_id is null)),
 check (receiver_id is null or receiver_id <> sender_id),
 check ((body is not null and audio_path is null and group_id is not null and char_length(trim(body)) between 1 and 1000) or
        (body is null and audio_path is not null and audio_path like sender_id::text || '/%' and char_length(audio_path) < 150))
);
create index social_v9_chat_group on public.social_v9_chat_messages(group_id,created_at desc);
create index social_v9_chat_direct on public.social_v9_chat_messages(sender_id,receiver_id,created_at desc);
alter table public.social_v9_groups enable row level security;
alter table public.social_v9_group_members enable row level security;
alter table public.social_v9_chat_messages enable row level security;
revoke all on public.social_v9_groups,public.social_v9_group_members,public.social_v9_chat_messages from public,anon,authenticated;
grant select,insert on public.social_v9_groups to authenticated;
grant select,insert,delete on public.social_v9_group_members to authenticated;
grant select,insert on public.social_v9_chat_messages to authenticated;
create policy v9_group_read on public.social_v9_groups for select to authenticated using (
 public.social_active() and public.social_mfa_allowed() and (owner_id=(select auth.uid()) or exists (
 select 1 from public.social_v9_group_members m where m.group_id=id and m.user_id=(select auth.uid()))));
create policy v9_group_create on public.social_v9_groups for insert to authenticated with check (
 owner_id=(select auth.uid()) and public.social_active() and public.social_mfa_allowed());
create policy v9_members_read on public.social_v9_group_members for select to authenticated using (
 user_id=(select auth.uid()) and public.social_active() and public.social_mfa_allowed());
create policy v9_members_invite on public.social_v9_group_members for insert to authenticated with check (
 public.social_active() and public.social_mfa_allowed() and user_id<>(select auth.uid()) and not public.social_block_exists(user_id)
 and exists(select 1 from public.social_v9_groups g where g.id=group_id and g.owner_id=(select auth.uid())));
create policy v9_members_leave on public.social_v9_group_members for delete to authenticated using (user_id=(select auth.uid()));
create policy v9_chat_read on public.social_v9_chat_messages for select to authenticated using (
 public.social_active() and public.social_mfa_allowed() and (
 (group_id is null and (sender_id=(select auth.uid()) or receiver_id=(select auth.uid()))) or
 (group_id is not null and exists(select 1 from public.social_v9_groups g where g.id=group_id))));
create policy v9_chat_send on public.social_v9_chat_messages for insert to authenticated with check (
 sender_id=(select auth.uid()) and public.social_active() and public.social_mfa_allowed() and (
 (group_id is null and receiver_id is not null and not public.social_block_exists(receiver_id)) or
 (group_id is not null and exists(select 1 from public.social_v9_groups g where g.id=group_id))));
-- Create group in one transaction; RLS checks each invitation. No privileges are elevated.
create function public.social_v9_create_group(p_name text,p_members uuid[]) returns uuid language plpgsql security invoker set search_path='' as $$
declare new_group uuid; begin
 if auth.uid() is null or coalesce(cardinality(p_members),0) not between 1 and 20 then raise exception '1-20 üye seçin'; end if;
 insert into public.social_v9_groups(owner_id,name) values(auth.uid(),trim(p_name)) returning id into new_group;
 insert into public.social_v9_group_members(group_id,user_id)
 select new_group,u from (select distinct unnest(p_members) as u) s;
 return new_group;
end $$;
revoke all on function public.social_v9_create_group(text,uuid[]) from public,anon;
grant execute on function public.social_v9_create_group(text,uuid[]) to authenticated;
-- Existing permissive storage policies are broad, so enforce RESTRICTIVE rules scoped only to the new bucket.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values ('social-v9-voice','social-v9-voice',false,8388608,array['audio/webm','audio/ogg','audio/mp4','audio/wav']);
create policy v9_voice_read_grant on storage.objects for select to authenticated using (bucket_id='social-v9-voice');
create policy v9_voice_read_guard on storage.objects as restrictive for select to authenticated using (
 bucket_id <> 'social-v9-voice' or (public.social_active() and public.social_mfa_allowed() and (
 (storage.foldername(name))[1]=(select auth.uid())::text or exists (
 select 1 from public.social_v9_chat_messages m where m.audio_path=name))));
create policy v9_voice_upload_grant on storage.objects for insert to authenticated with check (bucket_id='social-v9-voice');
create policy v9_voice_upload_guard on storage.objects as restrictive for insert to authenticated with check (
 bucket_id <> 'social-v9-voice' or (public.social_active() and public.social_mfa_allowed() and (storage.foldername(name))[1]=(select auth.uid())::text));
create policy v9_voice_update_guard on storage.objects as restrictive for update to authenticated using (bucket_id <> 'social-v9-voice') with check (bucket_id <> 'social-v9-voice');
create policy v9_voice_delete_grant on storage.objects for delete to authenticated using (bucket_id='social-v9-voice');
create policy v9_voice_delete_guard on storage.objects as restrictive for delete to authenticated using (
 bucket_id <> 'social-v9-voice' or ((storage.foldername(name))[1]=(select auth.uid())::text and not exists (
 select 1 from public.social_v9_chat_messages m where m.audio_path=name)));
create policy v9_voice_anon_guard on storage.objects as restrictive for all to anon using (bucket_id <> 'social-v9-voice') with check (bucket_id <> 'social-v9-voice');

create schema if not exists cs9_private;
revoke all on schema cs9_private from public,anon;
grant usage on schema cs9_private to authenticated;
create or replace function cs9_private.owns_group(p_group uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.social_v9_groups g where g.id=p_group and g.owner_id=auth.uid())
$$;
revoke all on function cs9_private.owns_group(uuid) from public,anon;
grant execute on function cs9_private.owns_group(uuid) to authenticated;
drop policy v9_members_invite on public.social_v9_group_members;
create policy v9_members_invite on public.social_v9_group_members for insert to authenticated with check (
 public.social_active() and public.social_mfa_allowed() and user_id<>(select auth.uid()) and not public.social_block_exists(user_id)
 and cs9_private.owns_group(group_id));
