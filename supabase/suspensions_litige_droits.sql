-- =========================================================
-- ColisConnect — DROITS RETIRES au compte suspendu (pas un bannissement)
-- 15/12/2026. Complement de suspensions_litige.sql.
-- =========================================================
-- Un compte au statut 'suspendu' reste connecte et peut LIRE le site, et peut
-- toujours ecrire dans son chat support (c'est la qu'il donne sa version).
-- Il ne peut plus : publier une offre, creer une demande, ouvrir une
-- conversation, ecrire a un membre, reserver, creer un prix special.
--
-- Pourquoi RESTRICTIVE et pas une policy classique : les policies sont
-- combinees par OR. Pour RETIRER un droit, il faut une policy restrictive
-- (ANDee avec les autres). L'ecriture est refusee par la base elle-meme :
-- un rafraichissement, une reconnexion ou un autre appareil ne changent rien.

create or replace function public.cc_suspendu(p_uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.suspensions_litige
     where cible_id = p_uid and statut = 'suspendu'
  );
$$;

grant execute on function public.cc_suspendu(uuid) to authenticated;

drop policy if exists cc_susp_ecriture on public.offers;
create policy cc_susp_ecriture on public.offers as restrictive
  for insert to authenticated with check (not public.cc_suspendu());
drop policy if exists cc_susp_maj on public.offers;
create policy cc_susp_maj on public.offers as restrictive
  for update to authenticated using (not public.cc_suspendu()) with check (not public.cc_suspendu());

drop policy if exists cc_susp_ecriture on public.parcel_requests;
create policy cc_susp_ecriture on public.parcel_requests as restrictive
  for insert to authenticated with check (not public.cc_suspendu());
drop policy if exists cc_susp_maj on public.parcel_requests;
create policy cc_susp_maj on public.parcel_requests as restrictive
  for update to authenticated using (not public.cc_suspendu()) with check (not public.cc_suspendu());

drop policy if exists cc_susp_ecriture on public.chat_messages;
create policy cc_susp_ecriture on public.chat_messages as restrictive
  for insert to authenticated with check (not public.cc_suspendu());

drop policy if exists cc_susp_ecriture on public.chat_threads;
create policy cc_susp_ecriture on public.chat_threads as restrictive
  for insert to authenticated with check (not public.cc_suspendu());
drop policy if exists cc_susp_maj on public.chat_threads;
create policy cc_susp_maj on public.chat_threads as restrictive
  for update to authenticated using (not public.cc_suspendu()) with check (not public.cc_suspendu());

drop policy if exists cc_susp_ecriture on public.reservations;
create policy cc_susp_ecriture on public.reservations as restrictive
  for insert to authenticated with check (not public.cc_suspendu());
drop policy if exists cc_susp_maj on public.reservations;
create policy cc_susp_maj on public.reservations as restrictive
  for update to authenticated using (not public.cc_suspendu()) with check (not public.cc_suspendu());

drop policy if exists cc_susp_ecriture on public.special_offers;
create policy cc_susp_ecriture on public.special_offers as restrictive
  for insert to authenticated with check (not public.cc_suspendu());
drop policy if exists cc_susp_maj on public.special_offers;
create policy cc_susp_maj on public.special_offers as restrictive
  for update to authenticated using (not public.cc_suspendu()) with check (not public.cc_suspendu());

drop policy if exists cc_susp_ecriture on public.offer_promotions;
create policy cc_susp_ecriture on public.offer_promotions as restrictive
  for insert to authenticated with check (not public.cc_suspendu());

-- =========================================================
-- RETOUR ARRIERE
--   drop policy if exists cc_susp_ecriture on public.offers; ... (les 11 policies)
--   drop function if exists public.cc_suspendu(uuid);
-- =========================================================
