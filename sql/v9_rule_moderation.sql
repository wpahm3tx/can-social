create table public.social_v9_moderation (
 id uuid primary key default gen_random_uuid(),
 source_type text not null check(source_type in('post','comment')),
 source_id uuid not null,
 post_id uuid not null,
 author_id uuid not null references public.profiles(id) on delete cascade,
 reason text not null,
 excerpt text not null,
 status text not null default 'pending' check(status in('pending','reviewed','dismissed')),
 created_at timestamptz not null default now(),
 unique(source_type,source_id,reason)
);
alter table public.social_v9_moderation enable row level security;
revoke all on public.social_v9_moderation from public,anon,authenticated;
grant select,update(status) on public.social_v9_moderation to authenticated;
create policy v9_moderation_admin_read on public.social_v9_moderation for select to authenticated using(public.social_is_admin() is true and public.social_active() is true and public.social_mfa_allowed() is true);
create policy v9_moderation_admin_update on public.social_v9_moderation for update to authenticated using(public.social_is_admin() is true and public.social_active() is true and public.social_mfa_allowed() is true) with check(public.social_is_admin() is true and public.social_active() is true and public.social_mfa_allowed() is true);
create function cs9_private.flag_content() returns trigger language plpgsql security definer set search_path='' as $$
declare text_value text; post_ref uuid; reason_value text; kind_value text; begin
 if auth.uid() is null or new.user_id<>auth.uid() then return new; end if;
 text_value:=coalesce(new.body,'');
 if tg_table_name='social_posts' then
   if new.kind='story' or new.audience is distinct from 'everyone' then return new;end if;
   post_ref:=new.id;kind_value:='post';
 else
   if not exists(select 1 from public.social_posts p where p.id=new.post_id and p.kind<>'story' and p.audience='everyone') then return new;end if;
   post_ref:=new.post_id;kind_value:='comment';
 end if;
 if (select count(*) from regexp_matches(text_value,'https?://','gi'))>=4 then reason_value:='Çok sayıda bağlantı / olası spam';
 elsif text_value ~* '(şifreni|parolanı|password|verification code|doğrulama kodunu).{0,40}(gönder|yolla|paylaş|send|share)' then reason_value:='Olası hesap bilgisi talebi';
 elsif text_value ~* '(seni öldüreceğim|seni öldürecem|i will kill you|i am going to kill you)' then reason_value:='Olası tehdit';
 end if;
 if reason_value is not null then insert into public.social_v9_moderation(source_type,source_id,post_id,author_id,reason,excerpt)
 values(kind_value,new.id,post_ref,new.user_id,reason_value,left(text_value,500)) on conflict(source_type,source_id,reason) do nothing;end if;
 return new;
end $$;
revoke all on function cs9_private.flag_content() from public,anon,authenticated;
create trigger v9_flag_posts after insert or update of body on public.social_posts for each row execute function cs9_private.flag_content();
create trigger v9_flag_comments after insert or update of body on public.social_comments for each row execute function cs9_private.flag_content();