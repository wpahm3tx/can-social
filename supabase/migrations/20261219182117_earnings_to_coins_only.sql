-- No purchases, withdrawals, approvals or legacy commission-free conversions.
revoke execute on function
  public.social_v8_withdraw_with_fee(bigint, uuid, bigint),
  public.social_v8_request_test_withdrawal(bigint, uuid),
  public.social_v8_review_test_withdrawal(uuid, text, text)
  from public, anon, authenticated, service_role;
revoke insert, update, delete, truncate on table public.social_v8_withdrawal_requests
  from public, anon, authenticated;

-- The existing RPC uses auth.uid(), locks the wallet, checks the user's earned
-- balance and debits it with the existing fee in the same transaction.
revoke execute on function public.social_v8_convert_with_fee(bigint, uuid, bigint)
  from public, anon;
grant execute on function public.social_v8_convert_with_fee(bigint, uuid, bigint)
  to authenticated;

-- Preserve deductions from historic transactions. 12 coins per unit of test
-- earnings after fees. Both the summary and RPC use thousandths of a unit.
create or replace function public.social_v8_test_wallet_summary()
returns jsonb language plpgsql security definer set search_path = ''
as $summary$
declare
  u uuid := auth.uid();
  bal bigint;
  earned numeric;
  sent numeric;
  received numeric;
  founder_income numeric;
  gross numeric;
  converted numeric;
  pending numeric;
  simulated numeric;
  available numeric;
begin
  if u is null or public.social_active() is not true or public.social_mfa_allowed() is not true then
    raise exception 'Yetkisiz erişim.';
  end if;
  select coalesce((select test_coins from public.social_v8_coin_wallets where user_id = u), 0) into bal;
  select coalesce(sum(creator_units), 0), coalesce(sum(coins), 0) into earned, received
    from public.social_v8_coin_gift_events where receiver_id = u and test_only;
  select coalesce(sum(coins), 0) into sent
    from public.social_v8_coin_gift_events where sender_id = u and test_only;
  select coalesce(sum(spent_units + fee_units), 0) into converted
    from public.social_v8_earning_conversions where user_id = u;
  select coalesce(sum(amount_units + fee_units) filter (where status = 'pending'), 0),
         coalesce(sum(amount_units + fee_units) filter (where status = 'simulated'), 0)
    into pending, simulated from public.social_v8_withdrawal_requests where user_id = u;
  available := greatest(0, earned - converted - pending - simulated);
  if public.social_v8_finance_is_founder() then
    select coalesce(sum(founder_units), 0), coalesce(sum(gross_units), 0)
      into founder_income, gross from public.social_v8_coin_gift_events where test_only;
  end if;
  return jsonb_build_object(
    'test_mode', true, 'test_coins', bal, 'sent_coins', sent, 'received_coins', received,
    'creator_test_income_tl', earned / 1000, 'founder_test_income_tl', founder_income / 1000,
    'platform_test_income_tl', gross / 1000, 'withdrawable_tl', 0,
    'available_test_income_tl', available / 1000, 'convertible_test_coins', floor(available * 3 / 250),
    'pending_test_withdrawal_tl', pending / 1000, 'converted_test_income_tl', converted / 1000,
    'simulated_withdrawal_tl', simulated / 1000, 'transaction_fee_percent', 40
  );
end;
$summary$;

revoke execute on function public.social_v8_test_wallet_summary() from public, anon;
notify pgrst, 'reload schema';
