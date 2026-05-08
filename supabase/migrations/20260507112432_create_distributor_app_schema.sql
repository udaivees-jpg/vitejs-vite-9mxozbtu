/*
  # Distributor App Schema

  ## Overview
  Creates the full schema for the distributor sales and rewards app.

  ## New Tables

  ### profiles
  - Extends auth.users with distributor-specific info
  - `id` - links to auth.users
  - `full_name` - distributor's full name
  - `phone` - contact number
  - `region` - distributor region/territory
  - `distributor_code` - unique code for the distributor

  ### sales
  - Records each sale made by a distributor
  - `id` - unique sale ID
  - `distributor_id` - FK to profiles
  - `amount` - sale amount in rupees
  - `description` - product/sale description
  - `sale_date` - date of sale
  - `created_at` - record creation timestamp

  ### rewards
  - Tracks cumulative reward points per distributor
  - `id` - unique reward record ID
  - `distributor_id` - FK to profiles
  - `total_points` - total accumulated points
  - `redeemed_points` - points already redeemed
  - `updated_at` - last update timestamp

  ### reward_transactions
  - Audit log of every point change
  - `id` - unique transaction ID
  - `distributor_id` - FK to profiles
  - `points` - points awarded (positive) or redeemed (negative)
  - `reason` - description of why points changed
  - `sale_id` - optional FK to sales table
  - `created_at` - timestamp

  ## Security
  - RLS enabled on all tables
  - Distributors can only read/write their own data
  - Points awarded automatically via trigger on sale insert

  ## Business Logic
  - 1 point per ₹1000 in sales (floor division)
  - Trigger auto-awards points on each new sale
*/

-- Profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  phone text DEFAULT '',
  region text DEFAULT '',
  distributor_code text UNIQUE,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Distributor can view own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Distributor can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Distributor can insert own profile"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- Sales table
CREATE TABLE IF NOT EXISTS sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  distributor_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  description text DEFAULT '',
  sale_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS sales_distributor_id_idx ON sales(distributor_id);
CREATE INDEX IF NOT EXISTS sales_sale_date_idx ON sales(sale_date);

ALTER TABLE sales ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Distributor can view own sales"
  ON sales FOR SELECT
  TO authenticated
  USING (auth.uid() = distributor_id);

CREATE POLICY "Distributor can insert own sales"
  ON sales FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = distributor_id);

-- Rewards table
CREATE TABLE IF NOT EXISTS rewards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  distributor_id uuid UNIQUE NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  total_points integer NOT NULL DEFAULT 0,
  redeemed_points integer NOT NULL DEFAULT 0,
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE rewards ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Distributor can view own rewards"
  ON rewards FOR SELECT
  TO authenticated
  USING (auth.uid() = distributor_id);

-- Reward transactions table
CREATE TABLE IF NOT EXISTS reward_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  distributor_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  points integer NOT NULL,
  reason text NOT NULL DEFAULT '',
  sale_id uuid REFERENCES sales(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS reward_transactions_distributor_id_idx ON reward_transactions(distributor_id);

ALTER TABLE reward_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Distributor can view own reward transactions"
  ON reward_transactions FOR SELECT
  TO authenticated
  USING (auth.uid() = distributor_id);

-- Function to handle new user registration: create profile and rewards record
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO profiles (id, full_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', '')
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO rewards (distributor_id, total_points, redeemed_points)
  VALUES (NEW.id, 0, 0)
  ON CONFLICT (distributor_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- Function to award points on sale insert (1 point per ₹1000)
CREATE OR REPLACE FUNCTION award_points_on_sale()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  earned_points integer;
BEGIN
  earned_points := FLOOR(NEW.amount / 1000)::integer;

  IF earned_points > 0 THEN
    -- Upsert rewards record
    INSERT INTO rewards (distributor_id, total_points, redeemed_points, updated_at)
    VALUES (NEW.distributor_id, earned_points, 0, now())
    ON CONFLICT (distributor_id) DO UPDATE
      SET total_points = rewards.total_points + earned_points,
          updated_at = now();

    -- Log the transaction
    INSERT INTO reward_transactions (distributor_id, points, reason, sale_id)
    VALUES (
      NEW.distributor_id,
      earned_points,
      'Sale of ₹' || NEW.amount::text || ' - earned ' || earned_points::text || ' points',
      NEW.id
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_sale_insert ON sales;
CREATE TRIGGER on_sale_insert
  AFTER INSERT ON sales
  FOR EACH ROW EXECUTE FUNCTION award_points_on_sale();
