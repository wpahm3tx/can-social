-- Run after original supabase.sql. Existing profiles preserved.
begin;
create table if not exists public.social_roles(user_id uuid primary key references auth.users(id) on delete cascade, role text not null check(role in ('owner','admin')));
create table if not exists public.social_status(user_id uuid primary key references auth.users(id) on delete cascade, verified boolean not null default false);
create table if not exists public.social_posts(id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, body text not null check(char_length(body) between 1 and 2000), created_at timestamptz default now());
create table if not exists public.social_reports(id uuid primary key default gen_random_uuid(), reporter uuid references auth.users(id) on delete set null, post_id uuid references public.social_posts(id) on delete set null, reason text not null check(char_length(reason) between 1 and 500), status text not null default 'open', created_at timestamptz default now());
create table if not exists public.social_announcements(id uuid primary key default gen_random_uuid(), body text not null check(char_length(body) between 1 and 1000), created_at timestamptz default now());
create table if not exists public.social_audit(id bigint generated always as identity primary key, actor uuid, action text not null, target uuid, created_at timestamptz default now());
create table if not exists public.social_settings(id int primary key check(id=1), posting_enabled boolean not null default true);
insert into public.social_settings(id) values(1) on conflict do nothing;
create or replace function public.social_is_admin() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.social_roles where user_id=auth.uid()) and exists(select 1 from auth.users where id=auth.uid() and (banned_until is null or banned_until<=now())) $$;
create or replace function public.social_active() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from auth.users where id=auth.uid() and (banned_until is null or banned_until<=now())) $$;
revoke all on function public.social_is_admin(),public.social_active() from public; grant execute on function public.social_is_admin(),public.social_active() to authenticated;
do $$ declare t text; begin foreach t in array array['social_roles','social_status','social_posts','social_reports','social_announcements','social_audit','social_settings'] loop execute format('alter table public.%I enable row level security',t); execute format('revoke all on public.%I from anon, authenticated',t); end loop; end $$;
grant select on public.social_status,public.social_posts,public.social_announcements,public.social_settings to authenticated;
grant insert on public.social_posts,public.social_reports to authenticated;
create policy social_status_read on public.social_status for select to authenticated using(public.social_active());
create policy social_posts_read on public.social_posts for select to authenticated using(public.social_active());
create policy social_posts_write on public.social_posts for insert to authenticated with check(public.social_active() and user_id=auth.uid() and (select posting_enabled from public.social_settings where id=1));
create policy social_reports_write on public.social_reports for insert to authenticated with check(public.social_active() and reporter=auth.uid() and status='open' and post_id is not null);
create policy social_announcements_read on public.social_announcements for select to authenticated using(public.social_active());
create policy social_settings_read on public.social_settings for select to authenticated using(public.social_active());
-- Restrictive policies block existing sessions of banned users.
create policy social_profiles_active on public.profiles as restrictive for all to authenticated using(public.social_active()) with check(public.social_active());
create policy social_avatar_active on storage.objects as restrictive for all to authenticated using(bucket_id<>'avatars' or public.social_active()) with check(bucket_id<>'avatars' or public.social_active());
create or replace function public.social_admin_data() returns jsonb language plpgsql security definer set search_path='' as $$ begin
if not public.social_is_admin() then raise exception 'Yetkisiz'; end if;
return jsonb_build_object('users',(select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]') from (select u.id,u.email,u.created_at,u.last_sign_in_at,coalesce(u.banned_until>now(),false) banned,p.username,p.full_name,p.bio,p.website,coalesce(s.verified,false) verified,r.role from auth.users u left join public.profiles p on p.id=u.id left join public.social_status s on s.user_id=u.id left join public.social_roles r on r.user_id=u.id) x),'posts',(select coalesce(jsonb_agg(to_jsonb(p) order by p.created_at desc),'[]') from public.social_posts p),'reports',(select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc),'[]') from public.social_reports r),'audit',(select coalesce(jsonb_agg(to_jsonb(a) order by a.id desc),'[]') from (select * from public.social_audit order by id desc limit 100) a),'settings',(select to_jsonb(s) from public.social_settings s where id=1)); end $$;
create or replace function public.social_admin_action(op text,target uuid default null,payload jsonb default '{}') returns void language plpgsql security definer set search_path='' as $$ declare owner_mode boolean; begin
if not public.social_is_admin() then raise exception 'Yetkisiz'; end if;
owner_mode:=exists(select 1 from public.social_roles where user_id=auth.uid() and role='owner');
if op in ('ban','unban','delete_user','edit','verify','grant_admin','revoke_admin') then
if not exists(select 1 from auth.users where id=target) then raise exception 'Kullanıcı bulunamadı'; end if;
if exists(select 1 from public.social_roles where user_id=target and role='owner') then raise exception 'Ana yönetici korunuyor'; end if;
if not owner_mode and exists(select 1 from public.social_roles where user_id=target) then raise exception 'Yönetici hesabı korunuyor'; end if;
end if;
case op
when 'ban' then update auth.users set banned_until=now()+interval '100 years' where id=target; delete from auth.sessions where user_id=target;
when 'unban' then update auth.users set banned_until=null where id=target;
when 'delete_user' then if target=auth.uid() then raise exception 'Kendi hesabınızı silemezsiniz'; end if; if exists(select 1 from storage.objects where owner_id=target::text) then raise exception 'Önce bu kullanıcının Storage dosyalarını Supabase üzerinden kaldırın'; end if; delete from auth.users where id=target;
when 'edit' then update public.profiles set full_name=payload->>'full_name', username=lower(trim(payload->>'username')),bio=payload->>'bio',website=payload->>'website' where id=target; if not found then raise exception 'Profil henüz oluşturulmamış'; end if;
when 'verify' then insert into public.social_status(user_id,verified) values(target,(payload->>'value')::boolean) on conflict(user_id) do update set verified=excluded.verified;
when 'grant_admin' then if not owner_mode then raise exception 'Sadece ana yönetici'; end if; insert into public.social_roles values(target,'admin') on conflict do nothing;
when 'revoke_admin' then if not owner_mode then raise exception 'Sadece ana yönetici'; end if; delete from public.social_roles where user_id=target and role='admin';
when 'delete_post' then delete from public.social_posts where id=target;
when 'resolve_report' then update public.social_reports set status='resolved' where id=target;
when 'announce' then insert into public.social_announcements(body) values(payload->>'body');
when 'posting' then update public.social_settings set posting_enabled=(payload->>'value')::boolean where id=1;
else raise exception 'Bilinmeyen işlem'; end case;
insert into public.social_audit(actor,action,target) values(auth.uid(),op,target); end $$;
revoke all on function public.social_admin_data(),public.social_admin_action(text,uuid,jsonb) from public;
grant execute on function public.social_admin_data(),public.social_admin_action(text,uuid,jsonb) to authenticated;
commit;
-- Create admin@admin.com via Authentication > Users > Add user (Auto Confirm).
-- Then run separately in SQL Editor:
-- insert into public.social_roles(user_id,role) select id,'owner' from auth.users where email='admin@admin.com' and email_confirmed_at is not null on conflict(user_id) do update set role='owner';
