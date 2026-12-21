CREATE OR REPLACE FUNCTION cs9_private.rankings(p_kind text DEFAULT 'creator'::text, p_window text DEFAULT 'daily'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$

declare

  viewer uuid := auth.uid();

  start_time timestamptz;

  result jsonb;

begin

  -- GUVENLIK

  if viewer is null

    or public.social_active() is not true

    or public.social_mfa_allowed() is not true

    or public.social_is_bot(viewer)
      is not false

  then

    raise exception 'Yetkisiz erisim.';

  end if;


  if not exists (

    select 1

    from public.social_v8_finance_config

    where id = 1

    and test_mode = true

    and payments_enabled = false

    and withdrawals_enabled = false

  ) then

    return '[]'::jsonb;

  end if;


  -- SIRALAMA TURU

  if p_kind is null

    or p_kind not in (

      'creator',

      'sender',

      'agency'

    )

  then

    raise exception 'Gecersiz siralama turu.';

  end if;


  -- TARIH FILTRESI

  if p_window = 'daily' then

    start_time :=
      now() - interval '24 hours';

  elsif p_window = 'weekly' then

    start_time :=
      now() - interval '7 days';

  elsif p_window = 'monthly' then
    start_time := now() - interval '30 days';
  elsif p_window = 'all' then

    start_time :=
      '-infinity'::timestamptz;

  else

    raise exception 'Gecersiz tarih araligi.';

  end if;


  -- SIRALAMALAR

  with eligible as (

    select

      p.id,

      p.username,

      r.creator_visible,

      r.sender_visible,

      r.agency_visible

    from public.profiles p

    join public.social_v8_ranking_preferences r

      on r.user_id = p.id

    where public.social_is_bot(p.id)
      is false

    and (

      r.creator_visible

      or r.sender_visible

      or r.agency_visible

    )

    and (

      p.id = viewer

      or (

        public.social_can_view_user(p.id)
          is true

        and public.social_block_exists(p.id)
          is false

      )

    )

  ),


  totals as (

    -- EN COK HEDIYE ALAN YAYINCILAR

    select

      u.id as user_id,

      null::uuid as agency_id,

      u.username::text as display_name,

      sum(e.coins) as total_coins

    from eligible u

    join public.social_v8_coin_gift_events e

      on e.receiver_id = u.id

    where p_kind = 'creator'

    and u.creator_visible = true

    and e.test_only = true

    and e.created_at >= start_time

    group by u.id, u.username


    union all


    -- EN COK HEDIYE GONDERENLER

    select

      u.id,

      null::uuid,

      u.username::text,

      sum(e.coins)

    from eligible u

    join public.social_v8_coin_gift_events e

      on e.sender_id = u.id

    where p_kind = 'sender'

    and u.sender_visible = true

    and e.test_only = true

    and e.created_at >= start_time

    group by u.id, u.username


    union all


    -- AJANS SIRALAMASI

    select

      null::uuid,

      a.id,

      a.name::text,

      sum(e.coins)

    from public.social_v8_agencies a

    join eligible owner

      on owner.id = a.owner_id

    join public.social_v8_agency_members m

      on m.agency_id = a.id

    join eligible creator

      on creator.id = m.user_id

    join public.social_v8_coin_gift_events e

      on e.receiver_id = m.user_id

    where p_kind = 'agency'

    and a.active = true

    and owner.agency_visible = true

    and creator.creator_visible = true

    and m.status = 'active'

    and m.joined_at is not null

    and e.test_only = true

    and e.created_at >= start_time

    and e.created_at >= m.joined_at

    group by a.id, a.name

  )


  select coalesce(

    jsonb_agg(

      to_jsonb(r)

      order by
        r.position,
        r.display_name,
        r.user_id,
        r.agency_id

    ),

    '[]'::jsonb

  )

  into result

  from (

    select

      rank() over (

        order by t.total_coins desc

      ) as position,

      t.user_id,

      t.agency_id,

      t.display_name,

      t.total_coins,

      true as test_only

    from totals t

    order by

      t.total_coins desc,

      t.display_name,

      t.user_id,

      t.agency_id

    limit 50

  ) r;


  return result;

end;

$function$
;
revoke all on function cs9_private.rankings(text,text) from public,anon;
grant execute on function cs9_private.rankings(text,text) to authenticated;
create function public.social_v9_rankings(p_kind text default 'creator',p_window text default 'daily') returns jsonb language sql security invoker set search_path='' as $$select cs9_private.rankings(p_kind,p_window)$$;
revoke all on function public.social_v9_rankings(text,text) from public,anon;
grant execute on function public.social_v9_rankings(text,text) to authenticated;