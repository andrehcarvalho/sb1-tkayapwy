/*
  # Create appointment_services table for multi-service support

  1. New Tables
    - `appointment_services`
      - `id` (uuid, primary key)
      - `appointment_id` (uuid, foreign key to appointments)
      - `service_id` (uuid, foreign key to services)
      - `service_name` (text, snapshot of service name)
      - `category` (text, snapshot of service category)
      - `unit_price` (numeric, snapshot of service price)
      - `duration_minutes` (integer, snapshot of service duration)
      - `professional_id` (uuid, optional foreign key to staff)
      - `position` (integer, order of services)
      - `created_at` (timestamp)

  2. Security
    - Enable RLS on `appointment_services` table
    - Add policies for authenticated users to manage their own appointment services via appointments table

  3. Data Migration
    - Migrate existing single-service appointments to the new table structure
    - Preserve all existing data with proper snapshots from services table
*/

-- Create the appointment_services table
CREATE TABLE IF NOT EXISTS public.appointment_services (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  appointment_id uuid NOT NULL REFERENCES public.appointments(id) ON DELETE CASCADE,
  service_id uuid NOT NULL REFERENCES public.services(id),
  service_name text NOT NULL,
  category text NOT NULL,
  unit_price numeric NOT NULL,
  duration_minutes integer NOT NULL,
  professional_id uuid REFERENCES public.staff(id),
  position integer NOT NULL DEFAULT 1,
  created_at timestamp with time zone DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.appointment_services ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Users can view their own appointment services"
  ON public.appointment_services
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.appointments
      WHERE appointments.id = appointment_services.appointment_id 
        AND appointments.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert their own appointment services"
  ON public.appointment_services
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.appointments
      WHERE appointments.id = appointment_services.appointment_id 
        AND appointments.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update their own appointment services"
  ON public.appointment_services
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.appointments
      WHERE appointments.id = appointment_services.appointment_id 
        AND appointments.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.appointments
      WHERE appointments.id = appointment_services.appointment_id 
        AND appointments.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete their own appointment services"
  ON public.appointment_services
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.appointments
      WHERE appointments.id = appointment_services.appointment_id 
        AND appointments.user_id = auth.uid()
    )
  );

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS appointment_services_appointment_id_idx 
  ON public.appointment_services(appointment_id);

CREATE INDEX IF NOT EXISTS appointment_services_service_id_idx 
  ON public.appointment_services(service_id);

CREATE INDEX IF NOT EXISTS appointment_services_professional_id_idx 
  ON public.appointment_services(professional_id);

-- Migrate existing single-service appointments to the new table structure
-- This is idempotent - it won't create duplicates if run multiple times
INSERT INTO public.appointment_services (
  appointment_id,
  service_id,
  service_name,
  category,
  unit_price,
  duration_minutes,
  professional_id,
  position,
  created_at
)
SELECT
  a.id AS appointment_id,
  s.id AS service_id,
  s.name AS service_name,
  s.category AS category,
  COALESCE(a.service_revenue_price, s.price) AS unit_price,
  s.duration_minutes AS duration_minutes,
  a.professional_id AS professional_id,
  1 AS position,
  a.created_at
FROM
  public.appointments a
JOIN
  public.services s ON a.service_id = s.id
WHERE
  a.service_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM public.appointment_services aps
    WHERE aps.appointment_id = a.id
  );