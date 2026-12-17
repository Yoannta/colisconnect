-- =========================================================
-- ColisConnect — RETOUR AU COMPTAGE DE 4 JOURS (18/12/2026, demande Yoyo)
-- =========================================================
-- Decision Yoyo : « remets le comptage a 4 jours, retire l'instantane ».
-- Le litige contacte la personne -> la ligne s'ouvre en 'en_attente' avec une
-- echeance a +4 jours. Le balayage horaire suspend a l'echeance si la personne
-- n'a pas repondu ; repondre dans le chat support (ou retirer la plainte)
-- arrete le chrono. La suspension posee par l'admin (cc_suspension_admin)
-- reste immediate : elle ne passe pas par ici.

create or replace function public.cc_suspension_ouvrir(p_litige bigint, p_debut timestamptz default null)
returns public.suspensions_litige
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.suspensions_litige;
  l record;
  d timestamptz;
begin
  d := coalesce(p_debut, now());
  select id, cible_id into l from public.litiges where id = p_litige;
  if l.id is null then raise exception 'litige % inconnu', p_litige; end if;
  if l.cible_id is null then raise exception 'litige % sans personne concernee', p_litige; end if;

  insert into public.suspensions_litige (cible_id, litige_id, reference, debut_le, echeance_le)
  values (l.cible_id, l.id, 'LIT-' || lpad(l.id::text, 5, '0'), d, d + interval '4 days')
  on conflict (litige_id) do nothing;

  select * into v from public.suspensions_litige where litige_id = p_litige;
  return v;
end $$;

revoke all on function public.cc_suspension_ouvrir(bigint, timestamptz) from public;
revoke all on function public.cc_suspension_ouvrir(bigint, timestamptz) from authenticated;

-- =========================================================
-- LE CLIENT REPOND -> LE CHRONO S'ARRETE (a la seconde)
-- =========================================================
create or replace function public.cc_suspension_reponse_client()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
begin
  if new.auteur <> 'client' then return new; end if;
  select user_id into v_user from public.support_threads where id = new.thread_id;
  if v_user is null then return new; end if;

  update public.suspensions_litige
     set statut = 'clos', clos_le = now(), leve_par = 'reponse_client'
   where cible_id = v_user and statut = 'en_attente' and debut_le < new.created_at;

  return new;
exception when others then
  raise warning 'cc_suspension_reponse_client: %', sqlerrm;
  return new;
end $$;

drop trigger if exists trg_suspension_reponse_client on public.support_messages;
create trigger trg_suspension_reponse_client
  after insert on public.support_messages
  for each row execute function public.cc_suspension_reponse_client();

-- =========================================================
-- LE PLAINTANT RETIRE SA PLAINTE -> le chrono s'arrete (ou la suspension tombe)
-- =========================================================
create or replace function public.cc_suspension_retrait_plainte(p_litige bigint)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare n int;
begin
  update public.suspensions_litige
     set statut = case statut when 'suspendu' then 'leve' else 'clos' end,
         leve_le = now(), leve_par = 'retrait_plainte'
   where litige_id = p_litige and statut in ('en_attente', 'suspendu');
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.cc_suspension_retrait_plainte(bigint) from public;
revoke all on function public.cc_suspension_retrait_plainte(bigint) from authenticated;


create or replace function public.cc_suspensions_balayer()
returns table (litige bigint, personne uuid, ref text)
language plpgsql
security definer
set search_path = public
as $$
declare
  s record;
  v_thread bigint;
  v_texte text;
  v_reponse boolean;
begin
  for s in
    select sl.id, sl.litige_id, sl.cible_id, sl.reference, sl.debut_le
      from public.suspensions_litige sl
      join public.litiges l on l.id = sl.litige_id
     where sl.statut = 'en_attente'
       and sl.echeance_le <= now()
       and l.statut = 'contacte'
     order by sl.echeance_le
  loop
    -- filet : la reponse a pu arriver sans que le declencheur la voie
    select exists (
      select 1 from public.support_messages m
        join public.support_threads t on t.id = m.thread_id
       where t.user_id = s.cible_id and m.auteur = 'client' and m.created_at > s.debut_le
    ) into v_reponse;

    if v_reponse then
      update public.suspensions_litige
         set statut = 'clos', clos_le = now(), leve_par = 'reponse_client'
       where id = s.id and statut = 'en_attente';
      continue;
    end if;

    update public.suspensions_litige
       set statut = 'suspendu', suspendu_le = now()
     where id = s.id and statut = 'en_attente';

    v_texte := 'Votre compte est desormais restreint : vous ne pouvez plus publier '
      || 'd''offre ni contacter des membres tant que ce litige n''est pas resolu. '
      || E'Vous pouvez toujours nous repondre ici.\n'
      || 'Reference du litige : ' || coalesce(s.reference, 'LIT-' || lpad(s.litige_id::text, 5, '0')) || '.'
      || E'\nPour retrouver vos droits : repondez a ce message (l''equipe etudie votre version), '
      || 'ou demandez au client de retirer sa plainte.';

    select id into v_thread from public.support_threads
     where user_id = s.cible_id and source = 'support';
    if v_thread is null then
      insert into public.support_threads (user_id, source, sujet)
      values (s.cible_id, 'support', 'Compte restreint') returning id into v_thread;
    end if;
    insert into public.support_messages (thread_id, auteur, texte, lu_equipe)
    values (v_thread, 'equipe', v_texte, false);
    update public.support_threads set updated_at = now() where id = v_thread;

    perform net.http_post(
      url := 'https://ntfy.sh/cc-notifs-7f3a91c2d84b',
      body := jsonb_build_object('id', 'suspension-' || s.litige_id::text,
        'texte', 'Suspension automatique : ' || coalesce(s.reference, '?') || ' — personne ' || s.cible_id::text),
      headers := '{"Content-Type": "application/json"}'::jsonb);

    litige := s.litige_id; personne := s.cible_id; ref := s.reference;
    return next;
  end loop;
end $$;

revoke all on function public.cc_suspensions_balayer() from public;
revoke all on function public.cc_suspensions_balayer() from authenticated;

