create table public.social_v9_pk (
 id uuid primary key default gen_random_uuid(),
 challenger_live uuid not null references public.social_live(id) on delete cascade,
 opponent_live uuid not null references public.social_live(id) on delete cascade,
 challenger_id uuid not null references public.profiles(id) on delete cascade,
 opponent_id uuid not null references public.profiles(id) on delete cascade,
 status text not null default 'pending' check(status in ('pending','active','declined','cancelled','ended')),
 created_at timestamptz not null default now(),
 started_at timestamptz,
 ends_at timestamptz,
 ended_at timestamptz,
 check(challenger_live<>opponent_live and challenger_id<>opponent_id)
);
create index v9_pk_challenger on public.social_v9_pk(challenger_live,created_at desc);
create index v9_pk_opponent on public.social_v9_pk(opponent_live,created_at desc);
alter table public.social_v9_pk enable row level security;
revoke all on public.social_v9_pk from public,anon,authenticated;
grant select on public.social_v9_pk to authenticated;
grant insert(challenger_live,opponent_live),update(status) on public.social_v9_pk to authenticated;
create policy v9_pk_read on public.social_v9_pk for select to authenticated using(
 public.social_active() and public.social_mfa_allowed() and ((select auth.uid()) in(challenger_id,opponent_id) or
 (status in('active','ended') and public.social_can_view_user(challenger_id) and public.social_can_view_user(opponent_id) and not public.social_block_exists(challenger_id) and not public.social_block_exists(opponent_id))));
create policy v9_pk_insert on public.social_v9_pk for insert to authenticated with check(challenger_id=(select auth.uid()) and status='pending' and public.social_active() and public.social_mfa_allowed());
create policy v9_pk_update on public.social_v9_pk for update to authenticated using((select auth.uid()) in(challenger_id,opponent_id) and public.social_active() and public.social_mfa_allowed()) with check((select auth.uid()) in(challenger_id,opponent_id) and public.social_active() and public.social_mfa_allowed());
create function cs9_private.pk_transition() returns trigger language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();c uuid;o uuid;begin
 if uid is null or public.social_active() is not true or public.social_mfa_allowed() is not true then raise exception 'Yetkisiz işlem';end if;
 if tg_op='INSERT' then
  select user_id into c from public.social_live where id=new.challenger_live and status='live' and ended_at is null;
  select user_id into o from public.social_live where id=new.opponent_live and status='live' and ended_at is null;
  if c is null or o is null or c<>uid or c=o or public.social_block_exists(o) is not false then raise exception 'Geçersiz rakip yayın'; end if;
  perform pg_advisory_xact_lock(hashtextextended(least(new.challenger_live::text,new.opponent_live::text),9));
  perform pg_advisory_xact_lock(hashtextextended(greatest(new.challenger_live::text,new.opponent_live::text),9));
  if exists(select 1 from public.social_v9_pk d where (d.challenger_live in(new.challenger_live,new.opponent_live) or d.opponent_live in(new.challenger_live,new.opponent_live)) and ((d.status='pending' and d.created_at>now()-interval '60 seconds') or (d.status='active' and d.ends_at>now()))) then raise exception 'Yayınlardan biri zaten düelloda veya davette';end if;
  new.challenger_id=c;new.opponent_id=o;new.status='pending';new.created_at=now();new.started_at=null;new.ends_at=null;new.ended_at=null;return new;
 end if;
 if uid not in(old.challenger_id,old.opponent_id) then raise exception 'Yetkisiz işlem';end if;
 if old.status='pending' and new.status='active' and uid=old.opponent_id and old.created_at>now()-interval '60 seconds'
 and public.social_block_exists(old.challenger_id) is false and (select count(*) from public.social_live where id in(old.challenger_live,old.opponent_live) and status='live' and ended_at is null)=2 then
  new.started_at=now();new.ends_at=now()+interval '3 minutes';
 elsif old.status='pending' and ((new.status='declined' and uid=old.opponent_id) or (new.status='cancelled' and uid=old.challenger_id)) then new.ended_at=now();
 elsif old.status='active' and new.status='ended' then new.ended_at=now();
 else raise exception 'Geçersiz düello durumu';end if;
 return new;
end $$;
revoke all on function cs9_private.pk_transition() from public,anon;
grant execute on function cs9_private.pk_transition() to authenticated;
create trigger v9_pk_transition before insert or update on public.social_v9_pk for each row execute function cs9_private.pk_transition();
create function cs9_private.pk_score(p_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare d public.social_v9_pk%rowtype; t timestamptz; a bigint;b bigint;begin
 if auth.uid() is null or public.social_active() is not true or public.social_mfa_allowed() is not true then raise exception 'Yetkisiz';end if;
 select * into d from public.social_v9_pk where id=p_id and status in('active','ended');
 if not found then return null;end if;
 if auth.uid() not in(d.challenger_id,d.opponent_id) and (public.social_can_view_user(d.challenger_id) is not true or public.social_can_view_user(d.opponent_id) is not true or public.social_block_exists(d.challenger_id) is not false or public.social_block_exists(d.opponent_id) is not false) then return null;end if;
 select least(d.ends_at,coalesce(d.ended_at,d.ends_at),coalesce(min(l.ended_at),d.ends_at)) into t from public.social_live l where l.id in(d.challenger_live,d.opponent_live);
 select coalesce(sum(coins) filter(where live_id=d.challenger_live),0),coalesce(sum(coins) filter(where live_id=d.opponent_live),0) into a,b from public.social_v8_coin_gift_events where live_id in(d.challenger_live,d.opponent_live) and test_only=true and created_at>=d.started_at and created_at<=least(t,now());
 return jsonb_build_object('a',a,'b',b,'ends_at',t,'finished',t<=now(),'test_only',true);
end $$;
revoke all on function cs9_private.pk_score(uuid) from public,anon;
grant execute on function cs9_private.pk_score(uuid) to authenticated;
create function public.social_v9_pk_score(p_id uuid) returns jsonb language sql stable security invoker set search_path='' as $$select cs9_private.pk_score(p_id)$$;
revoke all on function public.social_v9_pk_score(uuid) from public,anon;
grant execute on function public.social_v9_pk_score(uuid) to authenticated;