ALTER TABLE public.news
ADD COLUMN IF NOT EXISTS target_team_ids integer[];

ALTER TABLE public.news
ALTER COLUMN target_team_ids SET DEFAULT NULL;

ALTER TABLE public.news
DROP CONSTRAINT IF EXISTS news_public_target_team_ids_check;

ALTER TABLE public.news
ADD CONSTRAINT news_public_target_team_ids_check
CHECK (is_public = false OR target_team_ids IS NULL);

CREATE INDEX IF NOT EXISTS idx_news_target_team_ids
ON public.news
USING gin (target_team_ids);

CREATE OR REPLACE FUNCTION public.can_view_news_target(
  news_is_public boolean,
  news_target_team_ids integer[]
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    coalesce(news_is_public, false)
    OR coalesce(cardinality(news_target_team_ids), 0) = 0
    OR EXISTS (
      SELECT 1
      FROM public.profiles me
      WHERE me.id = (SELECT auth.uid())
        AND (
          me.role IN ('admin', 'coach')
          OR me.team_id = ANY(coalesce(news_target_team_ids, ARRAY[]::integer[]))
          OR EXISTS (
            SELECT 1
            FROM public.parent_children pc
            JOIN public.profiles child ON child.id = pc.child_id
            WHERE pc.parent_id = me.id
              AND child.team_id = ANY(coalesce(news_target_team_ids, ARRAY[]::integer[]))
          )
        )
    );
$$;

REVOKE ALL ON FUNCTION public.can_view_news_target(boolean, integer[]) FROM public;
GRANT EXECUTE ON FUNCTION public.can_view_news_target(boolean, integer[]) TO authenticated;

DROP POLICY IF EXISTS "Aktualności są widoczne dla wszystkich" ON public.news;
DROP POLICY IF EXISTS "Aktualności są widoczne dla zalogowanych" ON public.news;
DROP POLICY IF EXISTS "Aktualności są widoczne dla zalogowanych użytkowników" ON public.news;
DROP POLICY IF EXISTS "News are viewable by everyone" ON public.news;
DROP POLICY IF EXISTS "Publiczne aktualności są widoczne dla anonimowych" ON public.news;
DROP POLICY IF EXISTS "Aktualności są widoczne według odbiorców" ON public.news;
DROP POLICY IF EXISTS "Publiczne aktualności są widoczne anonimowo" ON public.news;

CREATE POLICY "Publiczne aktualności są widoczne anonimowo"
ON public.news
FOR SELECT
TO anon
USING (is_public = true);

CREATE POLICY "Aktualności są widoczne według odbiorców"
ON public.news
FOR SELECT
TO authenticated
USING (
  public.can_view_news_target(is_public, target_team_ids)
);
