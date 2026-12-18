-- =========================================================
-- ColisConnect — Personnes a risque : sources LITIGE et ADMIN (19/12/2026)
-- =========================================================
-- Demande Yoyo :
--   * une personne mise sous litige qui ne repond pas sous 4 jours est
--     publiee AUTOMATIQUEMENT (quand la suspension passe en 'suspendu') :
--     nom complet, e-mail, telephone (null si absent -> affiche « inconnu »
--     cote admin), pays et CAUSE DU LITIGE (message saisi par le plaignant).
--     Elle arrive dans « Personnes a risque en attente » (statut en_attente),
--     donc annulable par l'admin.
--   * l'action « Risque » de la section Utilisateurs cree aussi une ligne
--     en_attente avec les infos du profil (nom, e-mail, telephone, pays) et
--     la cause saisie dans la modale admin.
-- =========================================================

-- 1) Source ADMIN : action « Risque » de la section Utilisateurs -> en_attente
create or replace function public.cc_risque_admin(
  p_cible uuid,
  p_cause text,
  p_nom text default null,
  p_email text default null,
  p_telephone text default null,
  p_nationalite text default null
)
returns public.personnes_risque
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.personnes_risque;
  n text;
  m text;
  t text;
  t2 text;
  c text;
begin
  if not check_is_admin() then
    raise exception 'reserve a l''administration' using errcode = '42501';
  end if;
  if p_cible is null then
    raise exception 'personne visee obligatoire';
  end if;
  select full_name, email, phone_number, phone_number_2, country
    into n, m, t, t2, c
    from public.profiles
   where id = p_cible;
  insert into public.personnes_risque
    (source, statut, cree_par, cible_id, nom, nationalite, telephone, email, cause)
  values
    ('admin', 'en_attente', auth.uid(), p_cible,
     coalesce(nullif(trim(p_nom), ''), nullif(trim(n), ''), 'Personne concernee'),
     coalesce(nullif(trim(p_nationalite), ''), nullif(trim(c), '')),
     coalesce(nullif(trim(p_telephone), ''), nullif(trim(t), ''), nullif(trim(t2), '')),
     coalesce(nullif(trim(p_email), ''), nullif(trim(m), '')),
     coalesce(nullif(trim(p_cause), ''), 'Signalement admin'))
  returning * into v;
  return v;
end $$;

grant execute on function public.cc_risque_admin(uuid, text, text, text, text, text) to authenticated;

-- 2) Source LITIGE : suspension 'suspendu' apres 4 jours sans reponse
create or replace function public.cc_risque_depuis_suspension()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  n text;
  m text;
  t text;
  t2 text;
  c text;
  cible_nom_litige text;
  msg text;
  cause_txt text;
  ref text;
begin
  if new.statut = 'suspendu'
     and coalesce(new.origine, 'litige') = 'litige'
     and new.litige_id is not null then
    if not exists (
      select 1 from public.personnes_risque
       where source = 'litige' and cible_id = new.cible_id
    ) then
      select full_name, email, phone_number, phone_number_2, country
        into n, m, t, t2, c
        from public.profiles
       where id = new.cible_id;
      select message, cible_nom
        into msg, cible_nom_litige
        from public.litiges
       where id = new.litige_id;
      ref := coalesce(new.reference, 'LIT-' || lpad(new.litige_id::text, 5, '0'));
      cause_txt := coalesce(nullif(trim(msg), ''),
        'Litige ' || ref || ' : compte suspendu apres 4 jours sans reponse.');
      insert into public.personnes_risque
        (source, statut, cible_id, nom, nationalite, telephone, email, cause)
      values
        ('litige', 'en_attente', new.cible_id,
         coalesce(nullif(trim(n), ''), nullif(trim(cible_nom_litige), ''), 'Personne concernee'),
         nullif(trim(c), ''),
         coalesce(nullif(trim(t), ''), nullif(trim(t2), '')),
         nullif(trim(m), ''),
         cause_txt);
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_risque_depuis_suspension on public.suspensions_litige;
create trigger trg_risque_depuis_suspension
  after insert or update on public.suspensions_litige
  for each row execute function public.cc_risque_depuis_suspension();

-- =========================================================
-- RETOUR ARRIERE :
--   rejouer les definitions de cc_risque_admin et
--   cc_risque_depuis_suspension depuis supabase/personnes_risque.sql
--   (statut 'confirme', cause generique).
-- =========================================================
