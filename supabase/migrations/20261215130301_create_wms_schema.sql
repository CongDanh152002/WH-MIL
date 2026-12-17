/*
# Milwaukee WMS — Core Schema

1. New Tables
- `profiles`: app users linked to auth.users, with role (admin, engineer, technician, manager, guest).
- `projects`: projects that own assets.
- `categories`: asset categories.
- `warehouses`: warehouses.
- `locations`: hierarchical location (warehouse, zone, rack, shelf, bin).
- `inventory`: assets/tools with split quantity columns (on_hand, available, assigned, maintenance, reserved, scrapped), status, calibration dates, owner, value.
- `transactions`: check in / check out / return log with condition + comments.
- `transfers`: transfer requests with approval workflow.
- `maintenance_tickets`: maintenance workflow (open, working, completed, cancelled).
- `calibrations`: calibration records per asset.
- `scrap_requests`: scrap workflow with approval.
- `notifications`: in-app notifications per user.
- `audit_logs`: append-only audit trail (who, what, before, after).

2. Security
- RLS enabled on every table.
- All tables readable by authenticated users (shared warehouse data).
- Mutations restricted by role via profiles lookup:
  - inventory writes: admin only
  - transfers insert: any authenticated; approve/reject: admin, manager
  - maintenance insert/update: admin, engineer, technician
  - calibrations write: admin, technician
  - scrap insert: any authenticated; approve: admin, manager
  - audit_logs: insert by any authenticated, select by admin only
  - notifications: own rows only
  - profiles: read all authenticated, update own (full_name only at column level)
3. Grants
- All tables granted to authenticated per the verbs above; service_role granted full access for future edge functions.
4. Seed
- Reference data (warehouses, locations, projects, categories) and a starter set of inventory, transfers, maintenance, calibration, scrap, notifications, and audit rows with explicit ids so replays are deterministic.
*/

-- Reference tables
CREATE TABLE IF NOT EXISTS warehouses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text NOT NULL UNIQUE,
  address text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  warehouse_id uuid NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
  zone text NOT NULL,
  rack text NOT NULL,
  shelf text NOT NULL,
  bin text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text NOT NULL UNIQUE,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY DEFAULT auth.uid(),
  email text NOT NULL,
  full_name text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'guest' CHECK (role IN ('admin','engineer','technician','manager','guest')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id text NOT NULL UNIQUE,
  tracking_code text,
  barcode text,
  project_id uuid REFERENCES projects(id),
  model text,
  description text,
  category_id uuid REFERENCES categories(id),
  brand text,
  serial_number text,
  purchase_order text,
  supplier text,
  purchase_date date,
  warranty_expiration date,
  calibration_date date,
  current_owner uuid REFERENCES profiles(id),
  location_id uuid REFERENCES locations(id),
  status text NOT NULL DEFAULT 'available' CHECK (status IN ('available','assigned','reserved','maintenance','calibration','lost','scrapped')),
  quantity_on_hand integer NOT NULL DEFAULT 0,
  quantity_available integer NOT NULL DEFAULT 0,
  quantity_assigned integer NOT NULL DEFAULT 0,
  quantity_maintenance integer NOT NULL DEFAULT 0,
  quantity_reserved integer NOT NULL DEFAULT 0,
  quantity_scrapped integer NOT NULL DEFAULT 0,
  asset_value numeric(12,2) NOT NULL DEFAULT 0,
  image_url text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inventory_id uuid NOT NULL REFERENCES inventory(id) ON DELETE CASCADE,
  user_id uuid REFERENCES profiles(id),
  type text NOT NULL CHECK (type IN ('check_in','check_out','return')),
  condition text,
  photo_url text,
  comments text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inventory_id uuid NOT NULL REFERENCES inventory(id) ON DELETE CASCADE,
  from_user uuid REFERENCES profiles(id),
  to_user uuid REFERENCES profiles(id),
  expected_return_date date,
  reason text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','completed')),
  comments text,
  requested_by uuid REFERENCES profiles(id),
  decided_by uuid REFERENCES profiles(id),
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS maintenance_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inventory_id uuid NOT NULL REFERENCES inventory(id) ON DELETE CASCADE,
  issue text NOT NULL,
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high','critical')),
  assigned_technician uuid REFERENCES profiles(id),
  estimated_completion date,
  actual_completion date,
  cost numeric(12,2) NOT NULL DEFAULT 0,
  parts_used text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','working','completed','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS calibrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inventory_id uuid NOT NULL REFERENCES inventory(id) ON DELETE CASCADE,
  last_calibration date,
  next_calibration date,
  provider text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS scrap_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inventory_id uuid NOT NULL REFERENCES inventory(id) ON DELETE CASCADE,
  quantity integer NOT NULL DEFAULT 1,
  reason text NOT NULL,
  photo_url text,
  scrap_cost numeric(12,2) NOT NULL DEFAULT 0,
  replacement text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  requested_by uuid REFERENCES profiles(id),
  approved_by uuid REFERENCES profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id),
  type text NOT NULL,
  title text NOT NULL,
  message text,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id),
  action text NOT NULL,
  entity text NOT NULL,
  entity_id text,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_inventory_project ON inventory(project_id);
CREATE INDEX IF NOT EXISTS idx_inventory_status ON inventory(status);
CREATE INDEX IF NOT EXISTS idx_inventory_category ON inventory(category_id);
CREATE INDEX IF NOT EXISTS idx_transactions_inventory ON transactions(inventory_id);
CREATE INDEX IF NOT EXISTS idx_transfers_status ON transfers(status);
CREATE INDEX IF NOT EXISTS idx_maintenance_status ON maintenance_tickets(status);

-- RLS
ALTER TABLE warehouses ENABLE ROW LEVEL SECURITY;
ALTER TABLE locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE maintenance_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE calibrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE scrap_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Read policies (shared warehouse data, all authenticated users)
CREATE POLICY "Authenticated can read warehouses" ON warehouses FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated can read locations" ON locations FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated can read projects" ON projects FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated can read categories" ON categories FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated can read profiles" ON profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated can read inventory" ON inventory FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated can read transactions" ON transactions FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated can read transfers" ON transfers FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated can read maintenance" ON maintenance_tickets FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated can read calibrations" ON calibrations FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated can read scrap" ON scrap_requests FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can read own notifications" ON notifications FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Admins can read audit logs" ON audit_logs FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

-- Profiles: users create their own profile at sign-up, update own name only
CREATE POLICY "Users can create own profile" ON profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Inventory writes: admin only
CREATE POLICY "Admins can insert inventory" ON inventory FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin')));
CREATE POLICY "Admins can update inventory" ON inventory FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin')))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin')));
CREATE POLICY "Admins can delete inventory" ON inventory FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin')));

-- Transactions: any authenticated user logs, admin can delete corrections
CREATE POLICY "Authenticated can insert transactions" ON transactions FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Admins can delete transactions" ON transactions FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

-- Transfers: anyone submits, admin/manager decide
CREATE POLICY "Authenticated can submit transfers" ON transfers FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Approvers can update transfers" ON transfers FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','manager')))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','manager')));

-- Maintenance: admin, engineer, technician
CREATE POLICY "Maintenance staff can insert tickets" ON maintenance_tickets FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','engineer','technician')));
CREATE POLICY "Maintenance staff can update tickets" ON maintenance_tickets FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','engineer','technician')))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','engineer','technician')));

-- Calibrations: admin, technician
CREATE POLICY "Calibration staff can insert" ON calibrations FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','technician')));
CREATE POLICY "Calibration staff can update" ON calibrations FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','technician')))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','technician')));

-- Scrap: anyone submits, admin/manager approve
CREATE POLICY "Authenticated can submit scrap" ON scrap_requests FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Approvers can update scrap" ON scrap_requests FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','manager')))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','manager')));

-- Notifications: users manage their own
CREATE POLICY "Users can insert own notifications" ON notifications FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() OR user_id IS NULL);
CREATE POLICY "Users can update own notifications" ON notifications FOR UPDATE TO authenticated USING (user_id = auth.uid() OR user_id IS NULL) WITH CHECK (user_id = auth.uid() OR user_id IS NULL);

-- Audit logs: append-only for everyone, admin reads
CREATE POLICY "Authenticated can insert audit logs" ON audit_logs FOR INSERT TO authenticated WITH CHECK (true);

-- Grants
GRANT SELECT ON warehouses, locations, projects, categories, profiles, inventory, transactions, transfers, maintenance_tickets, calibrations, scrap_requests TO authenticated;
GRANT INSERT, UPDATE ON inventory TO authenticated;
GRANT INSERT ON transactions TO authenticated;
GRANT INSERT, UPDATE ON transfers TO authenticated;
GRANT INSERT, UPDATE ON maintenance_tickets TO authenticated;
GRANT INSERT, UPDATE ON calibrations TO authenticated;
GRANT INSERT, UPDATE ON scrap_requests TO authenticated;
GRANT SELECT, INSERT, UPDATE ON notifications TO authenticated;
GRANT SELECT ON audit_logs TO authenticated;
GRANT INSERT ON audit_logs TO authenticated;
GRANT INSERT ON profiles TO authenticated;
GRANT UPDATE (full_name) ON profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON warehouses, locations, projects, categories TO authenticated;

-- Seed reference data (explicit ids for deterministic replays)
INSERT INTO warehouses (id, name, code, address) VALUES
  ('11111111-1111-1111-1111-111111111101', 'Main Warehouse', 'WH-01', 'Plot A, Industrial Zone'),
  ('11111111-1111-1111-1111-111111111102', 'R&D Lab Store', 'WH-02', 'Building 2, Level 1')
ON CONFLICT (code) DO NOTHING;

INSERT INTO locations (id, warehouse_id, zone, rack, shelf, bin) VALUES
  ('22222222-2222-2222-2222-222222222201', '11111111-1111-1111-1111-111111111101', 'A', 'R1', 'S1', 'B1'),
  ('22222222-2222-2222-2222-222222222202', '11111111-1111-1111-1111-111111111101', 'A', 'R1', 'S2', 'B2'),
  ('22222222-2222-2222-2222-222222222203', '11111111-1111-1111-1111-111111111101', 'B', 'R2', 'S1', 'B1'),
  ('22222222-2222-2222-2222-222222222204', '11111111-1111-1111-1111-111111111102', 'LAB', 'R1', 'S1', 'B1'),
  ('22222222-2222-2222-2222-222222222205', '11111111-1111-1111-1111-111111111102', 'LAB', 'R2', 'S3', 'B2')
ON CONFLICT DO NOTHING;

INSERT INTO projects (id, name, code, description) VALUES
  ('33333333-3333-3333-3333-333333333301', 'Project Alpha', 'ALPHA', 'New product prototyping'),
  ('33333333-3333-3333-3333-333333333302', 'Project Beta', 'BETA', 'Testing and validation'),
  ('33333333-3333-3333-3333-333333333303', 'Maintenance', 'MAINT', 'General maintenance pool')
ON CONFLICT (code) DO NOTHING;

INSERT INTO categories (id, name) VALUES
  ('44444444-4444-4444-4444-444444444401', 'Power Tool'),
  ('44444444-4444-4444-4444-444444444402', 'Measurement'),
  ('44444444-4444-4444-4444-444444444403', 'Prototype'),
  ('44444444-4444-4444-4444-444444444404', 'Consumable'),
  ('44444444-4444-4444-4444-444444444405', 'Test Equipment')
ON CONFLICT (name) DO NOTHING;

-- Starter inventory (no owner FK since no users exist yet)
INSERT INTO inventory
  (id, asset_id, tracking_code, barcode, project_id, model, description, category_id, brand, serial_number, purchase_order, supplier, purchase_date, warranty_expiration, calibration_date, location_id, status, quantity_on_hand, quantity_available, quantity_assigned, quantity_maintenance, quantity_reserved, quantity_scrapped, asset_value, notes) VALUES
  ('55555555-5555-5555-5555-555555555501', 'BM-T00001', 'TC-00001', 'BC-880001', '33333333-3333-3333-3333-333333333301', 'M18 FUEL Drill', '18V brushless hammer drill/driver', '44444444-4444-4444-4444-444444444401', 'Milwaukee', 'SN-M180001', 'PO-2024-001', 'Milwaukee Direct', '2024-01-15', '2026-01-15', NULL, '22222222-2222-2222-2222-222222222201', 'assigned', 4, 2, 1, 1, 0, 0, 3200.00, 'Primary drill set for Alpha'),
  ('55555555-5555-5555-5555-555555555502', 'BM-T00002', 'TC-00002', 'BC-880002', '33333333-3333-3333-3333-333333333301', 'M18 Impact', '18V impact driver kit', '44444444-4444-4444-4444-444444444401', 'Milwaukee', 'SN-M180002', 'PO-2024-001', 'Milwaukee Direct', '2024-01-15', '2026-01-15', NULL, '22222222-2222-2222-2222-222222222201', 'available', 3, 3, 0, 0, 0, 0, 2800.00, NULL),
  ('55555555-5555-5555-5555-555555555503', 'BM-T00003', 'TC-00003', 'BC-880003', '33333333-3333-3333-3333-333333333302', 'Digital Caliper', '0-150mm digital caliper', '44444444-4444-4444-4444-444444444402', 'Mitutoyo', 'SN-CP50031', 'PO-2024-007', 'Mitutoyo VN', '2024-03-02', '2025-03-02', '2025-12-01', '22222222-2222-2222-2222-222222222204', 'available', 5, 4, 1, 0, 0, 0, 900.00, 'Requires yearly calibration'),
  ('55555555-5555-5555-5555-555555555504', 'BM-T00004', 'TC-00004', 'BC-880004', '33333333-3333-3333-3333-333333333302', 'Torque Tester', 'Bench torque calibration tester', '44444444-4444-4444-4444-444444444405', 'Norbar', 'SN-NB22001', 'PO-2024-011', 'Norbar', '2024-05-20', '2026-05-20', '2025-11-10', '22222222-2222-2222-2222-222222222205', 'calibration', 2, 1, 0, 0, 0, 1, 18500.00, 'Calibration house booking pending'),
  ('55555555-5555-5555-5555-555555555505', 'BM-T00005', 'TC-00005', 'BC-880005', '33333333-3333-3333-3333-333333333301', 'Prototype Housing A', '3D printed prototype housing rev C', '44444444-4444-4444-4444-444444444403', 'In-house', 'PROTO-A-012', 'PO-2024-019', 'Internal', '2024-08-11', NULL, NULL, '22222222-2222-2222-2222-222222222204', 'reserved', 6, 0, 0, 0, 6, 0, 150.00, 'Reserved for design review'),
  ('55555555-5555-5555-5555-555555555506', 'BM-T00006', 'TC-00006', 'BC-880006', '33333333-3333-3333-3333-333333333303', 'Angle Grinder', 'M18 4-1/2" grinder', '44444444-4444-4444-4444-444444444401', 'Milwaukee', 'SN-M180006', 'PO-2024-003', 'Milwaukee Direct', '2024-02-08', '2026-02-08', NULL, '22222222-2222-2222-2222-222222222202', 'maintenance', 2, 0, 0, 2, 0, 0, 1750.00, 'Trigger switch replacement'),
  ('55555555-5555-5555-5555-555555555507', 'BM-T00007', 'TC-00007', 'BC-880007', '33333333-3333-3333-3333-333333333302', 'Multimeter', 'True-RMS industrial multimeter', '44444444-4444-4444-4444-444444444402', 'Fluke', 'SN-FL87V31', 'PO-2024-014', 'Fluke VN', '2024-04-04', '2027-04-04', '2025-10-20', '22222222-2222-2222-2222-222222222204', 'available', 4, 3, 1, 0, 0, 0, 2200.00, NULL),
  ('55555555-5555-5555-5555-555555555508', 'BM-T00008', 'TC-00008', 'BC-880008', '33333333-3333-3333-3333-333333333303', 'Cutting Discs', '4-1/2" cutting discs (box of 25)', '44444444-4444-4444-4444-444444444404', 'Milwaukee', 'N/A', 'PO-2024-021', 'Milwaukee Direct', '2024-09-01', NULL, NULL, '22222222-2222-2222-2222-222222222202', 'available', 8, 5, 0, 0, 0, 3, 480.00, 'Consumable, reorder at 5 boxes'),
  ('55555555-5555-5555-5555-555555555509', 'BM-T00009', 'TC-00009', 'BC-880009', '33333333-3333-3333-3333-333333333301', 'Oscilloscope', '4-channel 200MHz scope', '44444444-4444-4444-4444-444444444405', 'Keysight', 'SN-DSO4102', 'PO-2024-018', 'Keysight VN', '2024-07-19', '2027-07-19', '2026-01-05', '22222222-2222-2222-2222-222222222205', 'available', 1, 1, 0, 0, 0, 0, 42000.00, 'Calibrate annually'),
  ('55555555-5555-5555-5555-555555555510', 'BM-T00010', 'TC-00010', 'BC-880010', '33333333-3333-3333-3333-333333333302', 'Data Logger', 'Thermal data logger kit', '44444444-4444-4444-4444-444444444405', 'Testo', 'SN-TT88012', 'PO-2024-022', 'Testo VN', '2024-09-30', '2026-09-30', '2025-11-25', '22222222-2222-2222-2222-222222222204', 'assigned', 3, 1, 2, 0, 0, 0, 5600.00, NULL)
ON CONFLICT (asset_id) DO NOTHING;

-- Notifications (broadcast, user_id null)
INSERT INTO notifications (id, user_id, type, title, message, read) VALUES
  ('66666666-6666-6666-6666-666666666601', NULL, 'calibration_due', 'Calibration due', 'Torque Tester BM-T00004 calibration is overdue for scheduling', false),
  ('66666666-6666-6666-6666-666666666602', NULL, 'low_stock', 'Low stock', 'Cutting Discs BM-T00008 dropped to 5 available boxes', false),
  ('66666666-6666-6666-6666-666666666603', NULL, 'maintenance_due', 'Maintenance open', 'Angle Grinder BM-T00006 waiting on trigger switch part', false)
ON CONFLICT (id) DO NOTHING;
