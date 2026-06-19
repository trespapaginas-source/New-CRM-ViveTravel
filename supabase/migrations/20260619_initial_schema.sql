-- 1. Crear Tipos ENUM personalizados
CREATE TYPE user_role AS ENUM ('admin_maestro', 'socio_operativo', 'socio_mayoritario', 'asesor');
CREATE TYPE booking_status AS ENUM ('cotizacion', 'confirmada', 'expirado_pendiente_anulacion', 'en_viaje', 'finalizada', 'cancelada');
CREATE TYPE commission_status AS ENUM ('bloqueado', 'liberado', 'pagado');
CREATE TYPE ledger_category AS ENUM (
  'client_payment', 
  'client_payment_iva',
  'provider_payment', 
  'opex', 
  'partner_withdrawal', 
  'commission_payout', 
  'penalty_retention', 
  'emergency_loss',
  'iva_payout',
  'reserve_transfer',
  'reserve_withdrawal'
);
CREATE TYPE task_type AS ENUM ('upload_voucher', 'confirm_checkin', 'customer_feedback');

-- 2. Crear Tabla de Perfiles (profiles)
CREATE TABLE profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  role user_role NOT NULL DEFAULT 'asesor',
  vault_balance_cents BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Crear Tabla de Clientes Históricos (clients)
CREATE TABLE clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  id_number TEXT UNIQUE NOT NULL, -- Cédula o Pasaporte
  email TEXT,
  phone TEXT,
  preferences_notes TEXT, -- Notas de salud, alergias, tipo de cama, etc.
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Crear Tabla de Reservas (bookings)
CREATE TABLE bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES clients(id) ON DELETE RESTRICT,
  client_name TEXT NOT NULL,
  client_phone TEXT NOT NULL,
  client_email TEXT NOT NULL,
  emergency_contact_name TEXT,
  emergency_contact_relationship TEXT,
  emergency_contact_phone TEXT,
  status booking_status NOT NULL DEFAULT 'cotizacion',
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  origin_channel TEXT NOT NULL,
  advisor_id UUID REFERENCES profiles(id) ON DELETE RESTRICT NOT NULL,
  plan_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  price_to_client_cents BIGINT NOT NULL DEFAULT 0,
  provider_costs_cents BIGINT NOT NULL DEFAULT 0,
  commission_cents BIGINT NOT NULL DEFAULT 0,
  commission_status_hito1 commission_status NOT NULL DEFAULT 'bloqueado', -- 40%
  commission_status_hito2 commission_status NOT NULL DEFAULT 'bloqueado', -- 60%
  trm_rate NUMERIC(15, 4) NOT NULL DEFAULT 1.0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Crear Tabla de Pasajeros de Reservas (booking_passengers)
CREATE TABLE booking_passengers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES bookings(id) ON DELETE CASCADE NOT NULL,
  full_name TEXT NOT NULL,
  id_number TEXT NOT NULL,
  birth_date DATE NOT NULL,
  preferences_notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Crear Tabla de Vuelos de Reservas (booking_flights)
CREATE TABLE booking_flights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES bookings(id) ON DELETE CASCADE NOT NULL,
  airline TEXT NOT NULL,
  flight_number TEXT NOT NULL,
  departure_airport TEXT NOT NULL,
  arrival_airport TEXT NOT NULL,
  departure_time TIMESTAMPTZ NOT NULL,
  arrival_time TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Crear Tabla de Hospedajes (booking_hotels)
CREATE TABLE booking_hotels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES bookings(id) ON DELETE CASCADE NOT NULL,
  hotel_name TEXT NOT NULL,
  room_type TEXT NOT NULL,
  board_basis TEXT NOT NULL,
  check_in_date DATE NOT NULL,
  check_out_date DATE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Crear Tabla de Documentos de Reservas (booking_documents)
CREATE TABLE booking_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES bookings(id) ON DELETE CASCADE NOT NULL,
  file_url TEXT NOT NULL,
  file_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('cedula', 'seguro_viaje', 'tiquetes_avion', 'voucher_hotel', 'otro')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. Crear Tabla de Historial de Estados (booking_status_history)
CREATE TABLE booking_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES bookings(id) ON DELETE CASCADE NOT NULL,
  old_status booking_status,
  new_status booking_status NOT NULL,
  changed_by UUID REFERENCES profiles(id) ON DELETE RESTRICT NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. Crear Tabla del Libro Mayor Financiero (ledger)
CREATE TABLE ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES bookings(id) ON DELETE RESTRICT,
  amount_cents BIGINT NOT NULL,
  category ledger_category NOT NULL,
  created_by UUID REFERENCES profiles(id) ON DELETE RESTRICT NOT NULL,
  description TEXT NOT NULL,
  is_approved BOOLEAN NOT NULL DEFAULT FALSE, -- Conciliación de Jean
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 11. Crear Tablas de Gastos Fijos (opex_templates & opex_instances)
CREATE TABLE opex_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  description TEXT NOT NULL,
  amount_cents BIGINT NOT NULL,
  due_day INT NOT NULL CHECK (due_day BETWEEN 1 AND 31),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE opex_instances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID REFERENCES opex_templates(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  amount_cents BIGINT NOT NULL,
  due_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'pagado')),
  paid_at TIMESTAMPTZ,
  receipt_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 12. Crear Tabla de Notas de Crédito de Proveedores (provider_credits)
CREATE TABLE provider_credits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_name TEXT NOT NULL,
  amount_cents BIGINT NOT NULL,
  remaining_amount_cents BIGINT NOT NULL,
  original_booking_id UUID REFERENCES bookings(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'disponible' CHECK (status IN ('disponible', 'agotado')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 13. Tabla de Devoluciones a Clientes (refund_requests)
CREATE TABLE refund_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES bookings(id) ON DELETE RESTRICT NOT NULL,
  total_paid_cents BIGINT NOT NULL,
  penalty_retained_cents BIGINT NOT NULL,
  net_refund_cents BIGINT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'transferido')),
  receipt_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 14. Tabla de Retiros de Bóveda (vault_withdrawals)
CREATE TABLE vault_withdrawals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES profiles(id) ON DELETE RESTRICT NOT NULL,
  amount_cents BIGINT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'transferido')),
  receipt_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 15. Tabla de Seguimiento Logístico de Reservas (tasks)
CREATE TABLE tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES bookings(id) ON DELETE CASCADE NOT NULL,
  type task_type NOT NULL,
  due_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'completada')),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 16. Tablas del Historial de Chat con IA (ai_chat_sessions & ai_chat_messages)
CREATE TABLE ai_chat_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL DEFAULT 'Nueva Conversación',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE ai_chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID REFERENCES ai_chat_sessions(id) ON DELETE CASCADE NOT NULL,
  sender TEXT NOT NULL CHECK (sender IN ('user', 'assistant')),
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 17. Tabla de Logs de Actividad de Auditoría Global (activity_log)
CREATE TABLE activity_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 18. Habilitar RLS en las 16 tablas del sistema
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_passengers ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_flights ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_hotels ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE opex_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE opex_instances ENABLE ROW LEVEL SECURITY;
ALTER TABLE provider_credits ENABLE ROW LEVEL SECURITY;
ALTER TABLE refund_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE vault_withdrawals ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_log ENABLE ROW LEVEL SECURITY;

-- 19. Trigger para sincronizar auth.users con public.profiles automáticamente al crear usuarios
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    new.id,
    new.email,
    COALESCE(new.raw_user_meta_data->>'full_name', 'Nuevo Usuario'),
    CASE 
      WHEN new.email = 'andres.trespalacios@yahoo.com' THEN 'admin_maestro'::user_role
      ELSE 'asesor'::user_role
    END
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 20. Trigger para validar el tope de comisión del 10% sobre la utilidad
CREATE OR REPLACE FUNCTION check_commission_cap()
RETURNS TRIGGER AS $$
DECLARE
  estimated_utility BIGINT;
  iva_amount BIGINT;
  gross_margin BIGINT;
BEGIN
  gross_margin := NEW.price_to_client_cents - NEW.provider_costs_cents;
  
  -- Si el margen es menor o igual a cero, la utilidad es cero
  IF gross_margin <= 0 THEN
    estimated_utility := 0;
  ELSE
    -- IVA del 19% sobre el margen de intermediación
    iva_amount := ((gross_margin::numeric / 1.19) * 0.19)::bigint;
    estimated_utility := gross_margin - iva_amount;
  END IF;

  -- Validar que la comisión no supere el 10% de la utilidad neta estimada
  IF NEW.commission_cents > (estimated_utility * 0.10) THEN
    RAISE EXCEPTION 'La comisión ingresada (% COP) supera el límite permitido del 10%% de la utilidad neta (% COP).', 
      (NEW.commission_cents::numeric / 100), (estimated_utility::numeric / 100);
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_cap_commission
  BEFORE INSERT OR UPDATE OF price_to_client_cents, provider_costs_cents, commission_cents ON bookings
  FOR EACH ROW EXECUTE FUNCTION check_commission_cap();
