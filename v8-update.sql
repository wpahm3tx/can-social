CREATE TABLE IF NOT EXISTS public.social_highlights (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id)
    ON DELETE CASCADE,
  title text NOT NULL CHECK (
    char_length(title) BETWEEN 1 AND 50
  ),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.social_highlight_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  highlight_id uuid NOT NULL
    REFERENCES public.social_highlights(id)
    ON DELETE CASCADE,
  post_id uuid NOT NULL
    REFERENCES public.social_posts(id)
    ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(highlight_id, post_id)
);

ALTER TABLE public.social_highlights
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.social_highlight_items
ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS highlights_read
ON public.social_highlights;

CREATE POLICY highlights_read
ON public.social_highlights
FOR SELECT TO authenticated
USING (
  public.social_can_view_user(user_id)
  AND public.social_mfa_allowed()
);

DROP POLICY IF EXISTS highlights_create
ON public.social_highlights;

CREATE POLICY highlights_create
ON public.social_highlights
FOR INSERT TO authenticated
WITH CHECK (
  user_id = auth.uid()
  AND public.social_active()
  AND public.social_mfa_allowed()
);

DROP POLICY IF EXISTS highlights_delete
ON public.social_highlights;

CREATE POLICY highlights_delete
ON public.social_highlights
FOR DELETE TO authenticated
USING (
  user_id = auth.uid()
  AND public.social_active()
  AND public.social_mfa_allowed()
);

DROP POLICY IF EXISTS highlight_items_read
ON public.social_highlight_items;

CREATE POLICY highlight_items_read
ON public.social_highlight_items
FOR SELECT TO authenticated
USING (
  public.social_mfa_allowed()
  AND EXISTS (
    SELECT 1
    FROM public.social_highlights h
    WHERE h.id = highlight_id
    AND public.social_can_view_user(h.user_id)
  )
);

DROP POLICY IF EXISTS highlight_items_create
ON public.social_highlight_items;

CREATE POLICY highlight_items_create
ON public.social_highlight_items
FOR INSERT TO authenticated
WITH CHECK (
  public.social_active()
  AND public.social_mfa_allowed()
  AND EXISTS (
    SELECT 1
    FROM public.social_highlights h
    JOIN public.social_posts p
      ON p.id = post_id
    WHERE h.id = highlight_id
    AND h.user_id = auth.uid()
    AND p.user_id = auth.uid()
    AND p.kind = 'story'
    AND p.audience = 'everyone'
    AND p.expires_at > now()
  )
);

DROP POLICY IF EXISTS highlight_items_delete
ON public.social_highlight_items;

CREATE POLICY highlight_items_delete
ON public.social_highlight_items
FOR DELETE TO authenticated
USING (
  public.social_active()
  AND public.social_mfa_allowed()
  AND EXISTS (
    SELECT 1
    FROM public.social_highlights h
    WHERE h.id = highlight_id
    AND h.user_id = auth.uid()
  )
);

GRANT SELECT, INSERT, DELETE
ON public.social_highlights
TO authenticated;

GRANT SELECT, INSERT, DELETE
ON public.social_highlight_items
TO authenticated;

CREATE OR REPLACE FUNCTION
public.social_v8_set_moderator(
  p_live uuid,
  p_user uuid,
  p_enabled boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN

  IF public.social_v8_is_live_host(p_live)
  IS NOT TRUE THEN
    RAISE EXCEPTION 'Yayın sahibi değilsiniz.';
  END IF;

  IF p_user IS NULL
     OR p_user = auth.uid()
     OR p_enabled IS NULL THEN
    RAISE EXCEPTION 'Geçersiz kullanıcı.';
  END IF;

  IF p_enabled THEN

    IF NOT EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = p_user
    )
    OR public.social_is_bot(p_user)
    IS NOT FALSE THEN
      RAISE EXCEPTION 'Geçersiz moderatör.';
    END IF;

    INSERT INTO public.social_v8_live_moderators (
      live_id,
      user_id,
      assigned_by
    )
    VALUES (
      p_live,
      p_user,
      auth.uid()
    )
    ON CONFLICT(live_id, user_id)
    DO NOTHING;

  ELSE

    DELETE FROM public.social_v8_live_moderators
    WHERE live_id = p_live
      AND user_id = p_user;

  END IF;

END;
$$;

REVOKE ALL ON FUNCTION
public.social_v8_set_moderator(uuid, uuid, boolean)
FROM public, anon;

GRANT EXECUTE ON FUNCTION
public.social_v8_set_moderator(uuid, uuid, boolean)
TO authenticated;

DROP POLICY IF EXISTS v8_moderator_delete_comment
ON public.social_live_comments;

CREATE POLICY v8_moderator_delete_comment
ON public.social_live_comments
FOR DELETE TO authenticated
USING (
  public.social_v8_is_live_mod(live_id)
);
