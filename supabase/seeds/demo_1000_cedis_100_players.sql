-- ============================================================================
-- LAST MAN STANDING RAFFLE — DEMO SEED (GHS 1,000 ENTRY / 100 PARTICIPANTS)
-- Creates a GHS 1,000 raffle (DEMO-1000) in FULL status with 100 entries.
-- Gross: GHS 100,000 | Profit: GHS 20,000 | Prize Pool: GHS 80,000
-- 1st: GHS 40,000 | 2nd: GHS 24,000 | 3rd: GHS 16,000
-- ============================================================================

DO $$
DECLARE
  v_admin_id    UUID;
  v_round_id    UUID;
  v_payment_id  UUID;
  v_num         INTEGER;
  v_names       TEXT[] := ARRAY[
    'KwameVanguard','AbenaCrown','KofiRoyale','EfuaMirage','YawSovereign',
    'AmaObsidian','KojoVertex','AkuaSilver','NanaLegend','EsiDynasty',
    'FiifiAegis','AdwoaRadiant','BoadiSpectre','MansaVelocity','OseiMonarch',
    'SerwaaPrism','TettehVector','YaaEmerald','KwekuOracle','ArabaSummit',
    'MensahNexus','AfiaCobalt','QuayeFalcon','NaaPhoenix','DansoTempest',
    'KukuaHorizon','AgyeiKinetic','MaameGlacier','OforiSentinel','DedeAurora',
    'AsareCipher','FafaValkyrie','GyasiBeacon','AbaSolstice','BaffourTriumph',
    'EnyoMagnet','TwumPinnacle','KorkorEmber','NiiColossus','DzifaStarlight',
    'PokuGenesis','SeyramHalo','AidooMatrix','KafuiCascade','OdarteyZenith',
    'MawuliQuartz','TakyiCatalyst','SenaMercury','KumiParadox','AfiyaZephyr',
    'AppiahStratos','EsinamVelvet','BoatengAtlas','NorkorDiamond','AnnanSolaris',
    'DelaKinetic','FrempongOmega','KluSpectra','SarpongValor','KorsahLumen',
    'DonkorApex','TsatsuEcho','LampteyCrest','AkotoTitan','QuarteyNova',
    'DarkoPulse','AsamoahDrift','BempongFlare','OcranComet','AddoVector',
    'NtimBolt','KyeiStorm','OpokuFrost','FrimpongBlaze','AduShadow',
    'SakyiJet','TawiahWave','AmoahSpark','LarteyVortex','YeboahCore',
    'KonaduFlux','BaahShift','KwartengGrid','ObengForge','SackeyClash',
    'CudjoeDawn','GyanWarp','HaganHaze','IddrisuJolt','JantuahPrime',
    'KorantengBeam','LomoteyLock','MirekuNode','NyarkoLink','OdoomRoot',
    'PaintsilPort','QuansahSync','RickettsHash','SamCode','TeyeFlag'
  ];
BEGIN
  -- ── 1. Find the admin profile ──────────────────────────────────────────
  SELECT id INTO v_admin_id FROM public.profiles
  WHERE email = '0596842918@lms.com' OR phone = '0596842918' OR role = 'admin'
  ORDER BY created_at ASC
  LIMIT 1;

  IF v_admin_id IS NULL THEN
    RAISE EXCEPTION 'Admin profile not found — register and run 0005 first';
  END IF;

  -- ── 2. Insert the GHS 1,000 raffle round (100 participants) ────────────
  -- 100 × 100,000 pesewas = 10,000,000 pesewas gross (GHS 100,000)
  -- Profit 2,000,000 (GHS 20,000) · Pool 8,000,000 (GHS 80,000)
  -- 1st: 4,000,000 (GHS 40,000) · 2nd: 2,400,000 (GHS 24,000) · 3rd: 1,600,000 (GHS 16,000)
  INSERT INTO public.raffle_rounds (
    id, round_code, name, description,
    entry_fee_pesewas, participant_capacity,
    gross_revenue_pesewas, owner_profit_pesewas, prize_pool_pesewas,
    allocation_method,
    first_prize_pesewas, second_prize_pesewas, third_prize_pesewas,
    status, confirmed_entries_count,
    financials_frozen_at, opens_at,
    created_by
  ) VALUES (
    gen_random_uuid(),
    'DEMO-1000',
    'Grand Jackpot GHS 1,000 — 100 Grid',
    '100-player high-stakes competition (GHS 1,000 entry, GHS 80,000 prize pool) ready for live draw.',
    100000, 100,
    10000000, 2000000, 8000000,
    'auto_50_30_20',
    4000000, 2400000, 1600000,
    'full', 100,
    now(), now() - interval '30 minutes',
    v_admin_id
  )
  RETURNING id INTO v_round_id;

  -- ── 3. Insert 100 payments + 100 entries ───────────────────────────────
  FOR v_num IN 1..100 LOOP
    INSERT INTO public.payment_submissions (
      round_id, user_id, amount_pesewas,
      momo_provider, sender_phone,
      transaction_reference,
      status, reviewed_by, reviewed_at
    ) VALUES (
      v_round_id, v_admin_id, 100000,
      'MTN MoMo',
      '024' || lpad((v_num * 1739)::text, 7, '0'),
      'DEMO1K-TXN-' || lpad(v_num::text, 4, '0'),
      'consumed', v_admin_id, now()
    )
    RETURNING id INTO v_payment_id;

    INSERT INTO public.entries (
      round_id, user_id, payment_id,
      display_name, assigned_number, status
    ) VALUES (
      v_round_id, v_admin_id, v_payment_id,
      v_names[v_num], v_num, 'alive'
    );
  END LOOP;

  RAISE NOTICE 'GHS 1,000 raffle created: round_id = %, round_code = DEMO-1000', v_round_id;
END;
$$;

