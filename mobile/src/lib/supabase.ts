import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

export type Profile = {
  id: string;
  full_name: string;
  phone: string;
  region: string;
  distributor_code: string | null;
  is_active: boolean;
  created_at: string;
};

export type Sale = {
  id: string;
  distributor_id: string;
  amount: number;
  description: string;
  sale_date: string;
  created_at: string;
};

export type Rewards = {
  id: string;
  distributor_id: string;
  total_points: number;
  redeemed_points: number;
  updated_at: string;
};

export type RewardTransaction = {
  id: string;
  distributor_id: string;
  points: number;
  reason: string;
  sale_id: string | null;
  created_at: string;
};
