-- Run only after V9 release is approved. Keeps real payments disabled.
update public.social_v8_gift_catalog set active=true
where name in ('V9 Kızıl Ay','V9 Kutup Yıldızı','V9 Kozmik Kurt','V9 Anka')
and exists(select 1 from public.social_v8_finance_config where id=1 and test_mode=true and payments_enabled=false and withdrawals_enabled=false);