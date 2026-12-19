create function cs9_private.agency_performance(p_days integer) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(r) order by r.test_coins desc,r.username),'[]'::jsonb) from (
 select p.id as user_id,p.username,
 (select count(*) from public.social_live l where l.user_id=p.id and l.created_at>=greatest(m.joined_at,now()-make_interval(days=>p_days))) as streams,
 (select coalesce(sum(g.coins),0) from public.social_v8_coin_gift_events g where g.receiver_id=p.id and g.test_only=true and g.created_at>=greatest(m.joined_at,now()-make_interval(days=>p_days))) as test_coins,
 (select count(*) from public.social_posts s where s.user_id=p.id and s.kind in('post','reel') and s.created_at>=greatest(m.joined_at,now()-make_interval(days=>p_days))) as posts
 from public.social_v8_agencies a join public.social_v8_agency_members m on m.agency_id=a.id join public.profiles p on p.id=m.user_id
 where auth.uid() is not null and public.social_active() is true and public.social_mfa_allowed() is true and a.owner_id=auth.uid() and a.active
 and m.status='active' and m.joined_at is not null and p_days in(7,30)) r
$$;
revoke all on function cs9_private.agency_performance(integer) from public,anon;
grant execute on function cs9_private.agency_performance(integer) to authenticated;
create function public.social_v9_agency_performance(p_days integer default 7) returns jsonb language sql security invoker set search_path='' as $$select cs9_private.agency_performance(p_days)$$;
revoke all on function public.social_v9_agency_performance(integer) from public,anon;
grant execute on function public.social_v9_agency_performance(integer) to authenticated;