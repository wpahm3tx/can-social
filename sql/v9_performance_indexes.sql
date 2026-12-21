-- V9-only optional indexes; apply after reviewing the release checklist.
CREATE INDEX IF NOT EXISTS social_v9_chat_receiver_idx ON public.social_v9_chat_messages (receiver_id,sender_id,created_at DESC);
CREATE INDEX IF NOT EXISTS social_v9_groups_owner_idx ON public.social_v9_groups (owner_id);
CREATE INDEX IF NOT EXISTS social_v9_moderation_author_idx ON public.social_v9_moderation (author_id);
CREATE INDEX IF NOT EXISTS social_v9_pk_challenger_user_idx ON public.social_v9_pk (challenger_id);
CREATE INDEX IF NOT EXISTS social_v9_pk_opponent_user_idx ON public.social_v9_pk (opponent_id);
