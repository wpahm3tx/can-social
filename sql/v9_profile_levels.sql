create function cs9_private.profile_summary(p_user uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare xp bigint; live_xp bigint; prof public.social_professional%rowtype;begin
 if auth.uid() is null or public.social_active() is not true or public.social_mfa_allowed() is not true then return null;end if;
 if p_user is null or not exists(select 1 from public.profiles where id=p_user) then return null;end if;
 if p_user<>auth.uid() and (public.social_can_view_user(p_user) is not true or public.social_block_exists(p_user) is not false) then return null;end if;
 select coalesce(sum(10+2*(select count(*) from public.social_likes l where l.post_id=p.id)+3*(select count(*) from public.social_comments c where c.post_id=p.id)),0) into xp from public.social_posts p where p.user_id=p_user and p.kind in('post','reel') and p.audience='everyone';
 select coalesce(sum(20+least(180,greatest(0,floor(extract(epoch from (l.ended_at-l.created_at))/60))))::bigint,0) into live_xp from public.social_live l where l.user_id=p_user and l.status='ended' and l.ended_at is not null;
 select * into prof from public.social_professional where user_id=p_user;
 return jsonb_build_object('xp',xp,'level',1+xp/100,'publisher_xp',live_xp,'publisher_level',1+live_xp/100,
 'account_type',coalesce(prof.account_type,'personal'),'category',case when prof.account_type in('creator','business') then prof.category else null end,
 'business_name',case when prof.account_type='business' then prof.business_name else null end,
 'contact_email',case when prof.account_type in('creator','business') and prof.show_contact then prof.contact_email else null end,
 'contact_phone',case when prof.account_type in('creator','business') and prof.show_contact then prof.contact_phone else null end);
end $$;
revoke all on function cs9_private.profile_summary(uuid) from public,anon;
grant execute on function cs9_private.profile_summary(uuid) to authenticated;
create function public.social_v9_profile_summary(p_user uuid) returns jsonb language sql stable security invoker set search_path='' as $$select cs9_private.profile_summary(p_user)$$;
revoke all on function public.social_v9_profile_summary(uuid) from public,anon;
grant execute on function public.social_v9_profile_summary(uuid) to authenticated;