/*
# Allow admins to manage warehouses and storage locations

1. Purpose
- The Warehouse Map screen now lets admins create, edit, and delete storage locations
  (Zone / Rack / Shelf / Bin) and warehouses. Previously only SELECT was allowed.

2. Security changes
- Adds INSERT, UPDATE, DELETE RLS policies on `warehouses` and `locations`,
  restricted to authenticated users whose profiles.role = 'admin'.
- Existing SELECT policies are unchanged; full CRUD grants for these tables
  were already granted to `authenticated` in the initial migration.
*/

DROP POLICY IF EXISTS "Admins can manage warehouses" ON warehouses;
CREATE POLICY "Admins can manage warehouses" ON warehouses FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

DROP POLICY IF EXISTS "Admins can edit warehouses" ON warehouses;
CREATE POLICY "Admins can edit warehouses" ON warehouses FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

DROP POLICY IF EXISTS "Admins can delete warehouses" ON warehouses;
CREATE POLICY "Admins can delete warehouses" ON warehouses FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

DROP POLICY IF EXISTS "Admins can manage locations" ON locations;
CREATE POLICY "Admins can manage locations" ON locations FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

DROP POLICY IF EXISTS "Admins can edit locations" ON locations;
CREATE POLICY "Admins can edit locations" ON locations FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

DROP POLICY IF EXISTS "Admins can delete locations" ON locations;
CREATE POLICY "Admins can delete locations" ON locations FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));
