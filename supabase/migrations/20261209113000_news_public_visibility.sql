ALTER TABLE public.news
ADD COLUMN is_public boolean NOT NULL DEFAULT false;

ALTER TABLE public.news ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Aktualności są widoczne dla wszystkich" ON public.news;
DROP POLICY IF EXISTS "Aktualności są widoczne dla zalogowanych" ON public.news;
DROP POLICY IF EXISTS "News are viewable by everyone" ON public.news;

DROP POLICY IF EXISTS "Publiczne aktualności są widoczne dla anonimowych" ON public.news;
DROP POLICY IF EXISTS "Aktualności są widoczne dla zalogowanych użytkowników" ON public.news;

CREATE POLICY "Publiczne aktualności są widoczne dla anonimowych"
ON public.news
FOR SELECT
TO anon
USING (is_public = true);

CREATE POLICY "Aktualności są widoczne dla zalogowanych użytkowników"
ON public.news
FOR SELECT
TO authenticated
USING (true);
