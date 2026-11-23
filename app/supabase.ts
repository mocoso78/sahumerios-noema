import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Producto = {
  id: string;
  codigo?: string | null;
  nombre: string;
  categoria: string;
  descripcion?: string | null;
  precio_minorista: number;
  precio_mayorista?: number | null;
  cantidad_minima_mayorista?: number | null;
  imagen?: string | null;
  imagenes?: string[] | null;
  medidas?: string | null;
  stock?: number;
  created_at?: string;
};
