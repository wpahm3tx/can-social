create function public.social_v9_rank_content(p_ids uuid[]) returns table(post_id uuid,score double precision,like_count bigint,comment_count bigint)
language sql stable security invoker set search_path='' as $$
 select p.id,
 (12.0/(1.0+greatest(0,extract(epoch from (now()-p.created_at))/86400))+
  2*ln(1+lc.n)+3*ln(1+cc.n)+case when exists(select 1 from public.social_follows f where f.follower_id=auth.uid() and f.following_id=p.user_id) then 4 else 0 end)::double precision,
 lc.n,cc.n
 from public.social_posts p
 cross join lateral(select count(*) as n from public.social_likes l where l.post_id=p.id) lc
 cross join lateral(select count(*) as n from public.social_comments c where c.post_id=p.id) cc
 where auth.uid() is not null and public.social_active() and public.social_mfa_allowed() and p.id=any(p_ids[1:200]) and p.kind in ('post','reel')
 order by 2 desc,p.created_at desc
$$;
revoke all on function public.social_v9_rank_content(uuid[]) from public,anon;
grant execute on function public.social_v9_rank_content(uuid[]) to authenticated;