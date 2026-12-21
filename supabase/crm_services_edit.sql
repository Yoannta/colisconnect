-- =========================================================
-- ColisConnect — CRM cargo : modifier / supprimer un service (21/12/2026)
-- Projet Supabase cftijcrpawnjmmpkigei.
-- =========================================================
--
-- POURQUOI CES POLICIES : la carte de service du CRM offre des boutons
-- Modifier et Supprimer. La table crm_services n'avait que les policies
-- select et insert du proprietaire ; sans update/delete, la modification
-- et la suppression etaient refusees par la RLS.
--
-- REGLES : un cargo connecte ne modifie et ne supprime que SES services
-- (auth.uid() = cargo_id), jamais ceux d'un autre. Rien d'autre ne change
-- (la lecture publique par le lien client reste la RPC security definer).
--
-- RETOUR ARRIERE :
--   drop policy if exists "crm_services_update_own" on public.crm_services;
--   drop policy if exists "crm_services_delete_own" on public.crm_services;

drop policy if exists "crm_services_update_own" on public.crm_services;
create policy "crm_services_update_own"
  on public.crm_services for update to authenticated
  using (auth.uid() = cargo_id)
  with check (auth.uid() = cargo_id);

drop policy if exists "crm_services_delete_own" on public.crm_services;
create policy "crm_services_delete_own"
  on public.crm_services for delete to authenticated
  using (auth.uid() = cargo_id);
