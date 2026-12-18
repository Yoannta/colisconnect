-- =========================================================
-- ColisConnect — CYCLE RISQUE v2 (19/12/2026, demande Yoyo)
--   * raison du retrait stockee sur la publication (raison_retrait) ;
--   * retirer / republier passent par l'Edge Function risque-message
--     (authentifiee, redaction LIA, messages support lies a action_ref=id) :
--     l'ancien RPC cc_risque_retirer(bigint) sans raison est retire.
-- La republication reutilise LA MEME ligne personnes_risque (meme id) :
--   annule -> en_attente (comme un admin qui retablit).
-- =========================================================

alter table public.personnes_risque add column if not exists raison_retrait text;

drop function if exists public.cc_risque_retirer(bigint);

-- RETOUR ARRIERE :
--   alter table public.personnes_risque drop column if exists raison_retrait;
--   recreer cc_risque_retirer(bigint) depuis supabase/personnes_risque_cycle.sql
-- =========================================================
