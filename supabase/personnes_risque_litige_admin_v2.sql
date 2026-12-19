-- =========================================================
-- ColisConnect — SIGNALEMENTS : sources ADMIN et LITIGE v2 (19/12/2026)
--   * le nom complet du profil reste en interne dans nom (admin seulement) ;
--   * le prenom public est stocke dans prenom (saisi/corrige par l'admin ou
--     premier mot du profil pour un litige) et seul ce prenom sort en public ;
--   * cc_risque_lire / cc_risque_modifier gerent le prenom (formulaire client) ;
--   * la consigne IA du message de litige est neutralisee (plus de fichage ni
--     d'innocence a prouver).
-- =========================================================

-- 1) Source ADMIN : action « Signaler » depuis Utilisateurs -> en_attente
drop function if exists public.cc_risque_admin(uuid, text, text, text, text, text);
create or replace function public.cc_risque_admin(
  p_cible uuid,
  p_cause text,
  p_nom text default null,
  p_email text default null,
  p_telephone text default null,
  p_nationalite text default null,
  p_prenom text default null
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
  v_nom text;
  v_prenom text;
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
  v_nom := coalesce(nullif(trim(p_nom), ''), nullif(trim(n), ''), 'Personne concernee');
  v_prenom := coalesce(nullif(trim(p_prenom), ''), split_part(v_nom, ' ', 1));
  insert into public.personnes_risque
    (source, statut, cree_par, cible_id, nom, prenom, nationalite, telephone, email, cause)
  values
    ('admin', 'en_attente', auth.uid(), p_cible,
     v_nom,
     v_prenom,
     coalesce(nullif(trim(p_nationalite), ''), nullif(trim(c), '')),
     coalesce(nullif(trim(p_telephone), ''), nullif(trim(t), ''), nullif(trim(t2), '')),
     coalesce(nullif(trim(p_email), ''), nullif(trim(m), '')),
     coalesce(nullif(trim(p_cause), ''), 'Signalement admin'))
  returning * into v;
  return v;
end $$;

grant execute on function public.cc_risque_admin(uuid, text, text, text, text, text, text) to authenticated;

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
  v_nom text;
  v_prenom text;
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
      v_nom := coalesce(nullif(trim(n), ''), nullif(trim(cible_nom_litige), ''), 'Personne concernee');
      v_prenom := split_part(v_nom, ' ', 1);
      insert into public.personnes_risque
        (source, statut, cible_id, nom, prenom, nationalite, telephone, email, cause)
      values
        ('litige', 'en_attente', new.cible_id,
         v_nom,
         v_prenom,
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

-- 3) Lecture par le client de SA publication : prenom public expose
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
    'nom', coalesce(nullif(btrim(r.prenom), ''), split_part(btrim(r.nom), ' ', 1)),
    'prenom', coalesce(nullif(btrim(r.prenom), ''), split_part(btrim(r.nom), ' ', 1)),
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

-- 4) Modification par le client : le champ saisie est le prenom public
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
    raise exception 'prenom et cause obligatoires';
  end if;
  if v_inconnu then
    v_nat := null; v_dep := null; v_arr := null;
  end if;
  select * into v_row from public.personnes_risque
   where id = p_id and cree_par = auth.uid() and source = 'client';
  if v_row.id is null then
    raise exception 'publication introuvable' using errcode = '42501';
  end if;
  if v_row.statut = 'annule' and coalesce(v_row.supprime_par, '') = 'admin' then
    update public.personnes_risque
       set nom = v_n,
           prenom = v_n,
           cause = v_c,
           nationalite = v_nat,
           pays_depart = v_dep,
           pays_arrivee = v_arr,
           pays_inconnu = v_inconnu,
           telephone = v_tel,
           email = v_mail
     where id = p_id;
    return jsonb_build_object('success', true, 'id', p_id, 'statut', 'annule',
                              'supprime_par', 'admin',
                              'reference', public.cc_risque_ref(p_id));
  end if;
  if v_row.statut not in ('en_attente', 'confirme') then
    raise exception 'publication retiree : modification impossible';
  end if;
  update public.personnes_risque
     set nom = v_n,
         prenom = v_n,
         cause = v_c,
         nationalite = v_nat,
         pays_depart = v_dep,
         pays_arrivee = v_arr,
         pays_inconnu = v_inconnu,
         telephone = v_tel,
         email = v_mail,
         statut = 'en_attente',
         traite_le = null,
         traite_par = null,
         supprime_par = null
   where id = p_id;
  return jsonb_build_object('success', true, 'id', p_id, 'statut', 'en_attente',
                            'reference', public.cc_risque_ref(p_id));
end $$;
grant execute on function public.cc_risque_modifier(bigint, text, text, text, text, text, boolean, text, text) to authenticated;

-- 5) Consigne IA du message de litige (config_ia.consigne prioritaire sur le code)
update public.config_ia
   set consigne = $txt$Tu es l'équipe ColisConnect (plateforme d'envoi de colis). Tu rédiges le message officiel adressé à une personne concernée par un signalement de litige.

Règles de forme : vouvoiement, ton calme et professionnel, une seule voix, français correct avec accents et ponctuation.
Commence exactement par « Le client <NOM> a signalé un litige à votre sujet. » puis reformule le motif en deux phrases maximum, de façon neutre et factuelle.
N'ajoute AUCUN fait ni détail que le client n'a pas écrit. Ne recopie pas ses fautes. Ne l'insulte pas. Ne qualifie jamais les faits (pas de vol, escroquerie, arnaque, fraude, menteur, coupable, délit, infraction). Si le motif est vague, reste général.
Demande sa version des faits sous 4 jours maximum.
Indique que sans réponse de sa part, son compte sera suspendu et qu'un signalement de litige sera examiné par l'équipe.
Ne parle pas de fichier, de fichage, de personne à risque, ni d'innocence à prouver.
Termine par « Référence du litige : <REF> » puis « L'équipe ColisConnect ».
110 mots maximum, pas de titre, pas de liste, pas d'emoji.
Réponds uniquement par le texte du message.$txt$
 where actif = true;

-- =========================================================
-- RETOUR ARRIERE :
--   rejouer cc_risque_admin, cc_risque_depuis_suspension, cc_risque_lire et
--   cc_risque_modifier depuis supabase/personnes_risque_litige_admin.sql et
--   supabase/personnes_risque_cycle3.sql ;
--   restaurer l'ancienne consigne config_ia (sauvegarde
--   D:/hermes/notes/config_ia_consigne_avant_20261219.txt).
-- =========================================================
