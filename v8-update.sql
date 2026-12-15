-- V8 moderator assignment and comment moderation
create or replace function public.social_v8_set_moderator(p_live uuid,p_user uuid,p_enabled boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 if public.social_v8_is_live_host(p_live) is not true then raise exception 'Yayın sahibi değilsiniz'; end if;
 if p_user is null or p_user=auth.uid() or p_enabled is null then raise exception 'Geçersiz kullanıcı'; end if;
 if p_enabled then
 if not exists(select 1 from public.profiles where id=p_user) or public.social_is_bot(p_user) is not false then raise exception 'Geçersiz moderatör'; end if;
 insert into public.social_v8_live_moderators(live_id,user_id,assigned_by) values(p_live,p_user,auth.uid()) on conflict(live_id,user_id) do nothing;
 else delete from public.social_v8_live_moderators where live_id=p_live and user_id=p_user;
 end if;
end $$;
revoke all on function public.social_v8_set_moderator(uuid,uuid,boolean) from public,anon;
grant execute on function public.social_v8_set_moderator(uuid,uuid,boolean) to authenticated;
drop policy if exists v8_moderator_delete_comment on public.social_live_comments;
create policy v8_moderator_delete_comment on public.social_live_comments for delete to authenticated using(public.social_v8_is_live_mod(live_id));
