-- ============================================================================
-- LAST MAN STANDING RAFFLE — DEMO SEED (25 PARTICIPANTS, GHS 100 ENTRY)
-- 4 named accounts receive 3 slots each (12 slots total):
--   0203030344, 0203445654, 0596842918, 0505678433
-- Remaining 13 slots are filled with random participants.
-- Gross: GHS 2,500 | Profit: GHS 500 | Pool: GHS 2,000 (1,000 / 600 / 400)
-- ============================================================================

DO $$
DECLARE
  v_admin_id    UUID;
  v_round_id    UUID;
  v_payment_id  UUID;
  v_num         INTEGER;
  v_slot        INTEGER;
  v_target_idx  INTEGER;
  v_user_id     UUID;
  v_user_name   TEXT;
  v_phone       TEXT;
  v_display     TEXT;
  v_targets     TEXT[] := ARRAY[
    '0203030344',
    '0203445654',
    '0596842918',
    '0505678433'
  ];
  v_random_names TEXT[] := ARRAY[
    'AkwasiCrest','AkosuaHex','NiiRaptor','BeatriceFlux','ClementWave',
    'DorisJet','EmmanuelRay','ReginaCore','IsaacBlitz','TheresaDash',
    'BrightBolt','ComfortStorm','DesmondShift'
  ];
BEGIN
  -- ── 1. Find admin profile ──────────────────────────────────────────────
  SELECT id INTO v_admin_id FROM public.profiles
  WHERE email = '0596842918@lms.com' OR phone = '0596842918' OR role = 'admin'
  ORDER BY created_at ASC
  LIMIT 1;

  IF v_admin_id IS NULL THEN
    RAISE EXCEPTION 'Admin profile not found — register and run 0005 first';
  END IF;

  -- ── 2. Insert the 25-player GHS 100 raffle round ──────────────────────
  INSERT INTO public.raffle_rounds (
    id, round_code, name, description,
    entry_fee_pesewas, participant_capacity, num_stages,
    gross_revenue_pesewas, owner_profit_pesewas, prize_pool_pesewas,
    allocation_method,
    first_prize_pesewas, second_prize_pesewas, third_prize_pesewas,
    status, confirmed_entries_count,
    financials_frozen_at, opens_at,
    created_by
  ) VALUES (
    gen_random_uuid(),
    'DEMO-025-100',
    'GHS 100 — 25-Slot Arena',
    '25-participant competition (GHS 100 entry, GHS 2,000 prize pool) ready for live draw.',
    10000, 25, 4,
    250000, 50000, 200000,
    'auto_50_30_20',
    100000, 60000, 40000,
    'full', 25,
    now(), now() - interval '20 minutes',
    v_admin_id
  )
  RETURNING id INTO v_round_id;

  -- ── 3. Assign 3 slots each to the 4 target accounts (slots 1..12) ─────
  v_num := 1;
  FOR v_target_idx IN 1..array_length(v_targets, 1) LOOP
    v_phone := v_targets[v_target_idx];
    v_user_id := NULL;
    v_user_name := NULL;

    SELECT id, full_name INTO v_user_id, v_user_name
    FROM public.profiles
    WHERE email = v_phone || '@lms.com' OR phone = v_phone
    LIMIT 1;

    IF v_user_id IS NULL THEN
      RAISE NOTICE 'Account % not found in profiles — assigning its 3 slots to admin fallback', v_phone;
      v_user_id := v_admin_id;
      v_user_name := 'Player-' || right(v_phone, 4);
    END IF;

    FOR v_slot IN 1..3 LOOP
      v_display := coalesce(nullif(trim(v_user_name), ''), 'Player-' || right(v_phone, 4)) || ' #' || v_slot;

      INSERT INTO public.payment_submissions (
        round_id, user_id, amount_pesewas,
        momo_provider, sender_name, sender_phone,
        transaction_reference,
        status, reviewed_by, reviewed_at
      ) VALUES (
        v_round_id, v_user_id, 10000,
        'MTN MoMo', v_display, v_phone,
        'DEMO25-TXN-' || lpad(v_num::text, 4, '0'),
        'consumed', v_admin_id, now()
      )
      RETURNING id INTO v_payment_id;

      INSERT INTO public.entries (
        round_id, user_id, payment_id,
        display_name, assigned_number, status
      ) VALUES (
        v_round_id, v_user_id, v_payment_id,
        v_display, v_num, 'alive'
      );

      v_num := v_num + 1;
    END LOOP;
  END LOOP;

  -- ── 4. Fill remaining 13 slots with random participants (slots 13..25) ─
  FOR v_slot IN 1..13 LOOP
    v_display := v_random_names[v_slot];
    v_phone := '024' || lpad(((v_slot * 7919) % 9000000 + 1000000)::text, 7, '0');

    INSERT INTO public.payment_submissions (
      round_id, user_id, amount_pesewas,
      momo_provider, sender_name, sender_phone,
      transaction_reference,
      status, reviewed_by, reviewed_at
    ) VALUES (
      v_round_id, v_admin_id, 10000,
      'Telecel Cash', v_display, v_phone,
      'DEMO25-TXN-' || lpad(v_num::text, 4, '0'),
      'consumed', v_admin_id, now()
    )
    RETURNING id INTO v_payment_id;

    INSERT INTO public.entries (
      round_id, user_id, payment_id,
      display_name, assigned_number, status
    ) VALUES (
      v_round_id, v_admin_id, v_payment_id,
      v_display, v_num, 'alive'
    );

    v_num := v_num + 1;
  END LOOP;

  RAISE NOTICE '25-player GHS 100 raffle created: round_id = %, round_code = DEMO-025-100', v_round_id;
END;
$$;

