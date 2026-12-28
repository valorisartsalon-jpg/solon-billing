ALTER TABLE public.stylists
ADD COLUMN IF NOT EXISTS daily_target_cents INTEGER NOT NULL DEFAULT 0
CHECK (daily_target_cents >= 0);

ALTER TABLE public.stylists
DROP COLUMN IF EXISTS monthly_target_cents;

CREATE OR REPLACE FUNCTION public.get_stylist_daily_target_report(
  p_user_id UUID,
  p_day_start TIMESTAMPTZ DEFAULT date_trunc('day', now())
)
RETURNS TABLE (
  stylist_id UUID,
  stylist_name TEXT,
  target_cents INTEGER,
  achieved_cents INTEGER,
  remaining_cents INTEGER,
  achievement_percent NUMERIC
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $$
  SELECT
    s.id AS stylist_id,
    s.name AS stylist_name,
    s.daily_target_cents AS target_cents,
    COALESCE(SUM(sa.total_cents) FILTER (
      WHERE sa.status <> 'refunded'
        AND sa.sale_date >= p_day_start
        AND sa.sale_date < p_day_start + interval '1 day'
    ), 0)::INTEGER AS achieved_cents,
    GREATEST(
      s.daily_target_cents - COALESCE(SUM(sa.total_cents) FILTER (
        WHERE sa.status <> 'refunded'
          AND sa.sale_date >= p_day_start
          AND sa.sale_date < p_day_start + interval '1 day'
      ), 0),
      0
    )::INTEGER AS remaining_cents,
    CASE
      WHEN s.daily_target_cents <= 0 THEN 0
      ELSE ROUND(
        COALESCE(SUM(sa.total_cents) FILTER (
          WHERE sa.status <> 'refunded'
            AND sa.sale_date >= p_day_start
            AND sa.sale_date < p_day_start + interval '1 day'
        ), 0)::NUMERIC * 100 / s.daily_target_cents,
        1
      )
    END AS achievement_percent
  FROM public.stylists s
  LEFT JOIN public.sales sa
    ON sa.stylist_id = s.id
   AND sa.user_id = s.user_id
  WHERE s.user_id = p_user_id
    AND s.user_id = auth.uid()
  GROUP BY s.id, s.name, s.daily_target_cents
  ORDER BY s.name;
$$;

GRANT EXECUTE ON FUNCTION public.get_stylist_daily_target_report(UUID, TIMESTAMPTZ)
TO authenticated;
