ALTER TABLE public.trainings
    ADD COLUMN IF NOT EXISTS starts_at TIMESTAMP WITH TIME ZONE;

CREATE INDEX IF NOT EXISTS idx_trainings_starts_at
    ON public.trainings(starts_at);

-- Convert only explicitly supported legacy formats. Text without a date, invalid
-- dates, and unknown month names remain NULL for manual review.
CREATE OR REPLACE FUNCTION pg_temp.parse_training_time(
    raw_value TEXT,
    fallback_year INTEGER
)
RETURNS TIMESTAMP WITH TIME ZONE
LANGUAGE plpgsql
AS $$
DECLARE
    value_text TEXT;
    parts TEXT[];
    parsed_date DATE;
    parsed_hour INTEGER;
    parsed_minute INTEGER;
    month_number INTEGER;
BEGIN
    value_text := btrim(COALESCE(raw_value, ''));
    IF value_text = '' THEN
        RETURN NULL;
    END IF;

    -- ISO timestamps containing Z or an offset are already unambiguous.
    IF value_text ~* '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}(:[0-9]{2}(\.[0-9]+)?)?(Z|[+-][0-9]{2}:[0-9]{2})$' THEN
        RETURN value_text::TIMESTAMP WITH TIME ZONE;
    END IF;

    -- ISO without an offset is interpreted as Europe/Warsaw, consistently with
    -- the application. Date-only ISO values use midnight.
    parts := regexp_match(
        value_text,
        '^([0-9]{4})-([0-9]{2})-([0-9]{2})([T ]([0-9]{2}):([0-9]{2})(:[0-9]{2}(\.[0-9]+)?)?)?$'
    );
    IF parts IS NOT NULL THEN
        parsed_date := make_date(parts[1]::INTEGER, parts[2]::INTEGER, parts[3]::INTEGER);
        parsed_hour := COALESCE(parts[5]::INTEGER, 0);
        parsed_minute := COALESCE(parts[6]::INTEGER, 0);
        RETURN (parsed_date + make_time(parsed_hour, parsed_minute, 0))
            AT TIME ZONE 'Europe/Warsaw';
    END IF;

    parts := regexp_match(
        value_text,
        '([0-9]{1,2})\.([0-9]{1,2})\.([0-9]{4})'
    );
    IF parts IS NULL THEN
        parts := regexp_match(
            value_text,
            '([0-9]{1,2})/([0-9]{1,2})/([0-9]{4})'
        );
    END IF;

    IF parts IS NOT NULL THEN
        parsed_date := make_date(parts[3]::INTEGER, parts[2]::INTEGER, parts[1]::INTEGER);
        parts := regexp_match(value_text, '([0-9]{1,2}):([0-9]{2})');
        IF parts IS NOT NULL THEN
            parsed_hour := parts[1]::INTEGER;
            parsed_minute := parts[2]::INTEGER;
        ELSE
            parsed_hour := 0;
            parsed_minute := 0;
        END IF;
        RETURN (parsed_date + make_time(parsed_hour, parsed_minute, 0))
            AT TIME ZONE 'Europe/Warsaw';
    END IF;

    parts := regexp_match(
        value_text,
        '([0-9]{1,2})[[:space:]]+([^[:space:],]+)([[:space:]]+([0-9]{4}))?[[:space:]]+([0-9]{1,2}):([0-9]{2})'
    );
    IF parts IS NOT NULL THEN
        month_number := CASE lower(parts[2])
            WHEN 'stycznia' THEN 1
            WHEN 'styczen' THEN 1
            WHEN 'styczeń' THEN 1
            WHEN 'lutego' THEN 2
            WHEN 'luty' THEN 2
            WHEN 'marca' THEN 3
            WHEN 'marzec' THEN 3
            WHEN 'kwietnia' THEN 4
            WHEN 'kwiecien' THEN 4
            WHEN 'kwiecień' THEN 4
            WHEN 'maja' THEN 5
            WHEN 'maj' THEN 5
            WHEN 'czerwca' THEN 6
            WHEN 'czerwiec' THEN 6
            WHEN 'lipca' THEN 7
            WHEN 'lipiec' THEN 7
            WHEN 'sierpnia' THEN 8
            WHEN 'sierpien' THEN 8
            WHEN 'sierpień' THEN 8
            WHEN 'września' THEN 9
            WHEN 'wrzesnia' THEN 9
            WHEN 'wrzesień' THEN 9
            WHEN 'wrzesien' THEN 9
            WHEN 'października' THEN 10
            WHEN 'pazdziernika' THEN 10
            WHEN 'październik' THEN 10
            WHEN 'pazdziernik' THEN 10
            WHEN 'listopada' THEN 11
            WHEN 'listopad' THEN 11
            WHEN 'grudnia' THEN 12
            WHEN 'grudzień' THEN 12
            WHEN 'grudzien' THEN 12
            ELSE NULL
        END;

        IF month_number IS NOT NULL THEN
            parsed_date := make_date(
                COALESCE(parts[4]::INTEGER, fallback_year),
                month_number,
                parts[1]::INTEGER
            );
            RETURN (
                parsed_date + make_time(parts[5]::INTEGER, parts[6]::INTEGER, 0)
            ) AT TIME ZONE 'Europe/Warsaw';
        END IF;
    END IF;

    RETURN NULL;
EXCEPTION
    WHEN OTHERS THEN
        RETURN NULL;
END;
$$;

UPDATE public.trainings
SET starts_at = pg_temp.parse_training_time(
    time,
    EXTRACT(YEAR FROM (CURRENT_TIMESTAMP AT TIME ZONE 'Europe/Warsaw'))::INTEGER
)
WHERE starts_at IS NULL
  AND time IS NOT NULL
  AND pg_temp.parse_training_time(
      time,
      EXTRACT(YEAR FROM (CURRENT_TIMESTAMP AT TIME ZONE 'Europe/Warsaw'))::INTEGER
  ) IS NOT NULL;

DROP FUNCTION pg_temp.parse_training_time(TEXT, INTEGER);
