/*
  # Add Admin Role and Audit Logging

  ## Overview
  Adds role-based access control for admin users and audit logging for security.

  ## New Tables

  ### user_roles
  - Stores user role assignments (admin, distributor)
  - `id` - unique role ID
  - `user_id` - FK to auth.users
  - `role` - either 'admin' or 'distributor'
  - `created_at` - timestamp

  ### audit_log
  - Records all sensitive actions for compliance
  - `id` - unique log ID
  - `user_id` - FK to auth.users
  - `action` - action type (create_sale, update_distributor, etc)
  - `resource_type` - type of resource affected
  - `resource_id` - ID of resource affected
  - `changes` - JSON of what changed
  - `created_at` - timestamp

  ## Changes to Existing Tables

  ### profiles
  - Add is_active boolean to disable distributors

  ## Security
  - RLS on user_roles: users can see own role, admins see all
  - RLS on audit_log: admins only, immutable
  - Role assignment restricted to backend
  - All sensitive actions logged automatically

  ## Important Notes
  1. Admin users must be assigned role via backend only
  2. No user can self-assign admin role via frontend
  3. Audit log is immutable (no updates/deletes)
*/

-- User roles table
CREATE TABLE IF NOT EXISTS user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('admin', 'distributor')),
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS user_roles_user_id_idx ON user_roles(user_id);
CREATE INDEX IF NOT EXISTS user_roles_role_idx ON user_roles(role);

ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own role"
  ON user_roles FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all roles"
  ON user_roles FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- Audit log table (immutable)
CREATE TABLE IF NOT EXISTS audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id text,
  changes jsonb,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audit_log_user_id_idx ON audit_log(user_id);
CREATE INDEX IF NOT EXISTS audit_log_action_idx ON audit_log(action);
CREATE INDEX IF NOT EXISTS audit_log_resource_idx ON audit_log(resource_type, resource_id);
CREATE INDEX IF NOT EXISTS audit_log_created_idx ON audit_log(created_at);

ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view audit log"
  ON audit_log FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Prevent audit log deletes"
  ON audit_log FOR DELETE
  USING (false);

CREATE POLICY "Prevent audit log updates"
  ON audit_log FOR UPDATE
  USING (false);

-- Add is_active to profiles
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'is_active'
  ) THEN
    ALTER TABLE profiles ADD COLUMN is_active boolean DEFAULT true;
  END IF;
END $$;

-- Assign existing users as distributors by default
INSERT INTO user_roles (user_id, role)
SELECT id, 'distributor' FROM auth.users
WHERE id NOT IN (SELECT user_id FROM user_roles)
ON CONFLICT DO NOTHING;

-- Audit function for logging actions
CREATE OR REPLACE FUNCTION audit_log_action(
  p_action text,
  p_resource_type text,
  p_resource_id text DEFAULT NULL,
  p_changes jsonb DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO audit_log (user_id, action, resource_type, resource_id, changes)
  VALUES (auth.uid(), p_action, p_resource_type, p_resource_id, p_changes);
END;
$$;

-- Trigger to log sales creation
CREATE OR REPLACE FUNCTION audit_sale_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO audit_log (user_id, action, resource_type, resource_id, changes)
  VALUES (
    NEW.distributor_id,
    'create_sale',
    'sales',
    NEW.id::text,
    jsonb_build_object('amount', NEW.amount, 'description', NEW.description, 'sale_date', NEW.sale_date)
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS audit_sale_insert_trigger ON sales;
CREATE TRIGGER audit_sale_insert_trigger
  AFTER INSERT ON sales
  FOR EACH ROW EXECUTE FUNCTION audit_sale_insert();
