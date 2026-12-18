-- =========================================================
-- ColisConnect — CYCLE DE VIE D'UNE PUBLICATION « PERSONNE A RISQUE »
-- 19/12/2026. Demande Yoyo :
--   * chaque publication a un identifiant unique (id + reference RIS-00001) ;
--   * message support automatique redige par LIA (Edge Function risque-message)
--     lie a CETTE publication via support_messages.action='risque' + action_ref=id ;
--   * le client peut Modifier (RPC cc_risque_modifier) ou Retirer
--     (RPC cc_risque_retirer -> statut 'annule' = etat « supprimer ») SA publication ;
--   * l'admin confirme -> statut 'confirme' = etat « active » -> la carte apparait
--     sur la page publique (RPC cc_risques_publics, champs surs uniquement).
-- Etats : statut en_attente -> etat « attente » ; confirme -> « active » ;
--         annule -> « supprimer ».
-- =========================================================

-- Reference lisible RIS-00001 (l'id reste la cle unique de liaison)
create or replace function public.cc_risque_ref(p_id bigint)
returns text language sql immutable as $$
  select 'RIS-' || lpad(p_id::text, 5, '0');
$$;
grant execute on function public.cc_risque_ref(bigint) to anon, authenticated;

-- Le client relit SA publication (pour pre-remplir la modale de modification)
create or replace function public.cc_risque_lire(p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare r public.personnes_risque;
begin
  if auth.uid() is null then
    raise exception 'connexion requise' using errcode = '42501';
  end if;
  select * into r from public.personnes_risque
   where id = p_id and cree_par = auth.uid() and source = 'client';
  if r.id is null then
    raise exception 'publication introuvable' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'id', r.id,
    'reference', public.cc_risque_ref(r.id),
    'nom', r.nom,
    'nationalite', r.nationalite,
    'pays_depart', r.pays_depart,
    'pays_arrivee', r.pays_arrivee,
    'pays_inconnu', r.pays_inconnu,
    'telephone', r.telephone,
    'email', r.email,
    'cause', r.cause,
    'statut', r.statut
  );
end $$;
grant execute on function public.cc_risque_lire(bigint) to authenticated;

-- Le client modifie SA publication (proprietaire uniquement).
-- Une publication deja confirmee (active) repasse en attente : l'admin revalide
-- les nouvelles informations avant qu'elle reapparaisse sur la page publique.
create or replace function public.cc_risque_modifier(
  p_id bigint,
  p_nom text,
  p_cause text,
  p_nationalite text default null,
  p_pays_depart text default null,
  p_pays_arrivee text default null,
  p_pays_inconnu boolean default false,
  p_telephone text default null,
  p_email text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nat text := nullif(trim(coalesce(p_nationalite, '')), '');
  v_dep text := nullif(trim(coalesce(p_pays_depart, '')), '');
  v_arr text := nullif(trim(coalesce(p_pays_arrivee, '')), '');
  v_tel text := nullif(trim(coalesce(p_telephone, '')), '');
  v_mail text := nullif(trim(coalesce(p_email, '')), '');
  v_n text := nullif(trim(coalesce(p_nom, '')), '');
  v_c text := nullif(trim(coalesce(p_cause, '')), '');
  v_inconnu boolean := coalesce(p_pays_inconnu, false);
  v_row public.personnes_risque;
begin
  if auth.uid() is null then
    raise exception 'connexion requise' using errcode = '42501';
  end if;
  if v_n is null or v_c is null then
    raise exception 'nom et cause obligatoires';
  end if;
  if v_inconnu then
    v_nat := null; v_dep := null; v_arr := null;
  end if;
  select * into v_row from public.personnes_risque
   where id = p_id and cree_par = auth.uid() and source = 'client';
  if v_row.id is null then
    raise exception 'publication introuvable' using errcode = '42501';
  end if;
  if v_row.statut not in ('en_attente', 'confirme') then
    raise exception 'publication retiree : modification impossible';
  end if;
  update public.personnes_risque
     set nom = v_n,
         cause = v_c,
         nationalite = v_nat,
         pays_depart = v_dep,
         pays_arrivee = v_arr,
         pays_inconnu = v_inconnu,
         telephone = v_tel,
         email = v_mail,
         statut = 'en_attente',
         traite_le = null,
         traite_par = null
   where id = p_id;
  return jsonb_build_object('success', true, 'id', p_id, 'statut', 'en_attente',
                            'reference', public.cc_risque_ref(p_id));
end $$;
grant execute on function public.cc_risque_modifier(bigint, text, text, text, text, text, boolean, text, text) to authenticated;

-- Le client retire SA publication -> etat « supprimer » cote admin.
create or replace function public.cc_risque_retirer(p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'connexion requise' using errcode = '42501';
  end if;
  update public.personnes_risque
     set statut = 'annule', traite_le = now(), traite_par = null
   where id = p_id and cree_par = auth.uid() and source = 'client'
     and statut in ('en_attente', 'confirme');
  if not found then
    raise exception 'publication introuvable ou deja retiree';
  end if;
  return jsonb_build_object('success', true, 'id', p_id, 'statut', 'annule',
                            'reference', public.cc_risque_ref(p_id));
end $$;
grant execute on function public.cc_risque_retirer(bigint) to authenticated;

-- Page publique « Personnes a risque » : uniquement les publications ACTIVES,
-- et uniquement des champs surs (jamais cree_par / telephone / email).
drop function if exists public.cc_risques_publics();
create function public.cc_risques_publics()
returns table (
  id bigint, reference text, nom text, cause text, pays text, created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id,
         public.cc_risque_ref(p.id),
         p.nom,
         p.cause,
         case
           when p.pays_inconnu then null
           when p.nationalite is not null then p.nationalite
           when p.pays_depart is not null or p.pays_arrivee is not null
             then trim(both ' ' from coalesce(p.pays_depart, '') || ' -> ' || coalesce(p.pays_arrivee, ''))
           else null
         end as pays,
         p.created_at
    from public.personnes_risque p
   where p.statut = 'confirme'
   order by p.created_at desc;
$$;
grant execute on function public.cc_risques_publics() to anon, authenticated;

-- Declencheur : a chaque nouvelle publication client, appeler l'Edge Function
-- risque-message (redaction LIA + message support lie a CETTE publication).
create or replace function public.cc_risque_message_auto()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform net.http_post(
    url := 'https://cftijcrpawnjmmpkigei.supabase.co/functions/v1/risque-message',
    body := jsonb_build_object('risque_id', new.id),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNmdGlqY3JwYXduam1tcGtpZ2VpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAxOTkwNzMsImV4cCI6MjA5NTc3NTA3M30.9gsGiyL9mxUKbKwwoUK9ToNOApYgZcfT15mszBVJfLM'));
  return new;
exception when others then
  raise warning 'cc_risque_message_auto: %', sqlerrm;
  return new;
end $$;

drop trigger if exists trg_risque_message_auto on public.personnes_risque;
create trigger trg_risque_message_auto
  after insert on public.personnes_risque
  for each row when (new.source = 'client' and new.cree_par is not null)
  execute function public.cc_risque_message_auto();

-- =========================================================
-- RETOUR ARRIERE :
--   drop trigger if exists trg_risque_message_auto on public.personnes_risque;
--   drop function if exists public.cc_risque_message_auto();
--   drop function if exists public.cc_risques_publics();
--   drop function if exists public.cc_risque_retirer(bigint);
--   drop function if exists public.cc_risque_modifier(bigint, text, text, text, text, text, boolean, text, text);
--   drop function if exists public.cc_risque_lire(bigint);
--   drop function if exists public.cc_risque_ref(bigint);
-- =========================================================
