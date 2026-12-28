ALTER TABLE public.stylists
ADD COLUMN IF NOT EXISTS monthly_salary_cents INTEGER NOT NULL DEFAULT 0
CHECK (monthly_salary_cents >= 0);

CREATE TABLE IF NOT EXISTS public.stylist_attendance (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  stylist_id UUID NOT NULL REFERENCES public.stylists(id) ON DELETE CASCADE,
  attendance_date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('present', 'half_day', 'absent', 'weekly_off', 'hourly_permission')),
  check_in TIME,
  check_out TIME,
  permission_minutes INTEGER NOT NULL DEFAULT 0 CHECK (permission_minutes >= 0),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, stylist_id, attendance_date)
);

ALTER TABLE public.stylist_attendance ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own stylist attendance" ON public.stylist_attendance;
CREATE POLICY "Users can read own stylist attendance"
ON public.stylist_attendance FOR SELECT
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own stylist attendance" ON public.stylist_attendance;
CREATE POLICY "Users can insert own stylist attendance"
ON public.stylist_attendance FOR INSERT
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own stylist attendance" ON public.stylist_attendance;
CREATE POLICY "Users can update own stylist attendance"
ON public.stylist_attendance FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own stylist attendance" ON public.stylist_attendance;
CREATE POLICY "Users can delete own stylist attendance"
ON public.stylist_attendance FOR DELETE
USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_stylist_attendance_user_month
ON public.stylist_attendance (user_id, attendance_date);

CREATE INDEX IF NOT EXISTS idx_stylist_attendance_stylist_month
ON public.stylist_attendance (stylist_id, attendance_date);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.stylist_attendance TO authenticated;
