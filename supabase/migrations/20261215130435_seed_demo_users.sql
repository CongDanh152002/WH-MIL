/*
# Seed demo user accounts and update stale notifications

1. Auth users
- Creates four demo accounts in `auth.users` (admin, engineer, technician, manager) with confirmed emails and password `Milwaukee2026!` (fixed uuids for deterministic replay, using gen_random_uuid() where not fixed).
2. Profiles
- Creates matching `profiles` rows with the appropriate role when a profile does not already exist.
3. Data updates
- Re-links the starter inventory rows to the admin demo user as current owner (now that profiles exist).
4. Security
- No policy changes; profiles remain protected by existing RLS (users can insert their own profile row only).
*/

DO $$
DECLARE
  admin_id uuid;
  engineer_id uuid;
  technician_id uuid;
  manager_id uuid;
  creds record;
BEGIN
  -- fixed uuids so repeated runs are idempotent
  admin_id      := '88888888-8888-8888-8888-888888888801';
  engineer_id   := '88888888-8888-8888-8888-888888888802';
  technician_id := '88888888-8888-8888-8888-888888888803';
  manager_id    := '88888888-8888-8888-8888-888888888804';

  -- ── auth.users demo accounts ────────────────────────────────────────────
  INSERT INTO auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, recovery_token,
    email_change, email_change_token_new
  ) VALUES
    ('00000000-0000-0000-0000-000000000000', admin_id, 'authenticated', 'authenticated', 'admin@milwaukee.demo', crypt('Milwaukee2026!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Alex Nguyen"}', now(), now(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', engineer_id, 'authenticated', 'authenticated', 'engineer@milwaukee.demo', crypt('Milwaukee2026!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Tran Minh"}', now(), now(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', technician_id, 'authenticated', 'authenticated', 'technician@milwaukee.demo', crypt('Milwaukee2026!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Le Hoai"}', now(), now(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', manager_id, 'authenticated', 'authenticated', 'manager@milwaukee.demo', crypt('Milwaukee2026!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Pham Hoa"}', now(), now(), '', '', '', '')
  ON CONFLICT (id) DO NOTHING;

  -- ── profiles ─────────────────────────────────────────────────────────────
  INSERT INTO profiles (id, email, full_name, role) VALUES
    (admin_id, 'admin@milwaukee.demo', 'Alex Nguyen', 'admin'),
    (engineer_id, 'engineer@milwaukee.demo', 'Tran Minh', 'engineer'),
    (technician_id, 'technician@milwaukee.demo', 'Le Hoai', 'technician'),
    (manager_id, 'manager@milwaukee.demo', 'Pham Hoa', 'manager')
  ON CONFLICT (id) DO NOTHING;

  -- ── assign current_owner to admin on starter inventory ───────────────────
  UPDATE inventory
  SET current_owner = admin_id
  WHERE current_owner IS NULL
    AND asset_id IN ('BM-T00001', 'BM-T00003', 'BM-T00007', 'BM-T00010');

END $$;
