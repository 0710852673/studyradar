-- Keep student suggestion moderation atomic in the Supabase migration history.
-- The row lock prevents duplicate review; the transaction publishes the resource
-- and updates the suggestion together or rolls both changes back.

CREATE OR REPLACE FUNCTION public.review_resource_suggestion(
  p_id uuid,
  p_decision text,
  p_response text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_suggestion public.resource_suggestions%ROWTYPE;
  v_actor uuid := auth.uid();
BEGIN
  IF v_actor IS NULL OR NOT public.has_role(v_actor, 'admin') THEN
    RAISE EXCEPTION 'Administrator access required'
      USING ERRCODE = '42501';
  END IF;

  IF p_decision IS NULL OR p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Invalid review decision';
  END IF;

  IF p_response IS NOT NULL AND char_length(p_response) > 500 THEN
    RAISE EXCEPTION 'Review response is too long';
  END IF;

  SELECT *
    INTO v_suggestion
    FROM public.resource_suggestions
   WHERE id = p_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Resource suggestion not found';
  END IF;

  IF v_suggestion.status <> 'pending' THEN
    RAISE EXCEPTION 'This suggestion has already been reviewed';
  END IF;

  IF p_decision = 'approved' AND EXISTS (
    SELECT 1
      FROM public.resources
     WHERE normalized_url = v_suggestion.normalized_url
       AND status <> 'archived'
  ) THEN
    RAISE EXCEPTION 'This link is already in the resource directory';
  END IF;

  UPDATE public.resource_suggestions
     SET status = p_decision,
         admin_response = COALESCE(
           NULLIF(trim(p_response), ''),
           CASE WHEN p_decision = 'approved' THEN 'Approved and published.' ELSE 'Not approved.' END
         ),
         reviewed_by = v_actor,
         reviewed_at = now()
   WHERE id = p_id;

  IF p_decision = 'approved' THEN
    INSERT INTO public.resources (
      name, url, normalized_url, description, category, subjects, exams,
      publisher, status, featured, created_by
    ) VALUES (
      v_suggestion.name, v_suggestion.url, v_suggestion.normalized_url,
      v_suggestion.description, v_suggestion.category, v_suggestion.subjects,
      v_suggestion.exams, 'Student suggestion', 'published', false, v_actor
    );
  END IF;

  RETURN jsonb_build_object('id', p_id, 'status', p_decision);
END;
$$;

REVOKE ALL ON FUNCTION public.review_resource_suggestion(uuid, text, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_resource_suggestion(uuid, text, text)
  TO authenticated, service_role;
