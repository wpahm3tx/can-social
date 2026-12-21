create table public.social_v9_calls (
 id uuid primary key default gen_random_uuid(),
 caller_id uuid not null references public.profiles(id) on delete cascade,
 callee_id uuid not null references public.profiles(id) on delete cascade,
 mode text not null check(mode in ('audio','video')),
 status text not null default 'pending' check(status in ('pending','accepted','declined','cancelled','ended')),
 created_at timestamptz not null default now(),
 accepted_at timestamptz,
 ended_at timestamptz,
 check(caller_id<>callee_id)
);
create index social_v9_calls_caller on public.social_v9_calls(caller_id,created_at desc);
create index social_v9_calls_callee on public.social_v9_calls(callee_id,created_at desc);
alter table public.social_v9_calls enable row level security;
revoke all on public.social_v9_calls from public,anon,authenticated;
grant select on public.social_v9_calls to authenticated;
grant insert(caller_id,callee_id,mode),update(status) on public.social_v9_calls to authenticated;
create policy v9_call_read on public.social_v9_calls for select to authenticated using(public.social_active() and public.social_mfa_allowed() and (caller_id=(select auth.uid()) or callee_id=(select auth.uid())));
create policy v9_call_create on public.social_v9_calls for insert to authenticated with check(public.social_active() and public.social_mfa_allowed() and caller_id=(select auth.uid()) and status='pending' and not public.social_block_exists(callee_id));
create policy v9_call_update on public.social_v9_calls for update to authenticated using(public.social_active() and public.social_mfa_allowed() and (caller_id=(select auth.uid()) or callee_id=(select auth.uid()))) with check(public.social_active() and public.social_mfa_allowed() and (caller_id=(select auth.uid()) or callee_id=(select auth.uid())));
create function cs9_private.call_transition() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='INSERT' then
   if auth.uid() is null or auth.uid()<>new.caller_id then raise exception 'Geçersiz arama'; end if;
   if exists(select 1 from public.social_v9_calls c where c.caller_id=auth.uid() and c.created_at>now()-interval '10 seconds') then raise exception 'Yeni arama için bekleyin'; end if;
   new.created_at=now();new.status='pending';new.accepted_at=null;new.ended_at=null;return new;
 end if;
 if auth.uid() is null or auth.uid() not in (old.caller_id,old.callee_id) then raise exception 'Yetkiniz yok';end if;
 if old.status='pending' and new.status='accepted' and auth.uid()=old.callee_id and old.created_at>now()-interval '60 seconds' and not public.social_block_exists(old.caller_id) then new.accepted_at=now();
 elsif old.status='pending' and ((new.status='declined' and auth.uid()=old.callee_id) or (new.status='cancelled' and auth.uid()=old.caller_id)) then new.ended_at=now();
 elsif old.status='accepted' and new.status='ended' then new.ended_at=now();
 else raise exception 'Geçersiz arama durumu';end if;
 return new;
end $$;
revoke all on function cs9_private.call_transition() from public,anon;
grant execute on function cs9_private.call_transition() to authenticated;
create trigger social_v9_call_transition before insert or update on public.social_v9_calls for each row execute function cs9_private.call_transition();