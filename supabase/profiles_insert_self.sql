-- =========================================================
-- Inscription : le profil doit pouvoir être créé par son propriétaire
-- Appliqué en base le 13/12/2026 (migration « profiles_insert_self »).
-- =========================================================
--
-- Symptôme : « new row violates row-level security policy for table profiles » à la
-- création d'un compte.
--
-- Cause : après signUp, le front fait un `upsert` sur public.profiles. Un upsert
-- (INSERT ... ON CONFLICT DO UPDATE) exige une policy INSERT **et** UPDATE. La table
-- n'avait AUCUNE policy INSERT — seulement SELECT (connectés), UPDATE (le sien) et ALL
-- (admin). Tant que la confirmation d'e-mail était active, signUp ne rendait aucune
-- session et l'upsert était simplement ignoré (un avertissement en console). Depuis que
-- la session est immédiate, l'upsert s'exécute et se fait refuser : l'inscription casse.
--
-- Correctif : un utilisateur peut créer SA ligne, jamais celle d'un autre.

drop policy if exists profiles_insert_self on public.profiles;

create policy profiles_insert_self on public.profiles
  for insert
  to public
  with check (id = auth.uid());

-- =========================================================
-- RETOUR ARRIÈRE
--   drop policy if exists profiles_insert_self on public.profiles;
-- =========================================================
