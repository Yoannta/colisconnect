import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

// risque-message — messages support automatiques du cycle « personne a risque ».
//   1. action vide   : appel par le trigger apres insertion (source=client).
//                      Message initial LIA + action='risque' (Modifier/Retirer).
//   2. action=retirer: client proprietaire + raison >= 5 caracteres.
//                      statut -> 'annule', supprime_par='user' (+ raison_retrait) ;
//                      si supprime_par='admin', l'etat reste verrouille (aucun
//                      changement) et un message fixe sans bouton Republier est poste.
//                      Sinon : efface l'action des anciens messages de CETTE
//                      publication ; nouveau message LIA avec bouton
//                      'Republier ma publication de risque' (action='risque_republier').
//   3. action=republier : client proprietaire d'une publication annulee par le user.
//                      refuse si supprime_par='admin' ; sinon statut -> 'en_attente',
//                      supprime_par=null (meme id, pas de nouvelle publication) ;
//                      efface l'action des anciens messages ; nouveau message LIA
//                      avec les 2 boutons Modifier/Retirer (action='risque').

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function reference(id: number) {
  return "RIS-" + String(id).padStart(5, "0");
}

function gabaritInitial(prenom: string, cause: string, ref: string) {
  return [
    `Vous avez enregistré un signalement de litige concernant ${prenom}.`,
    `Faits indiqués : « ${cause} ».`,
    "",
    "Nous prenons ce signalement en compte. Il sera vérifié par l'équipe avant toute publication éventuelle.",
    "Un signalement manifestement faux ou abusif peut entraîner une sanction prévue par les règles de la plateforme.",
    "",
    `Référence de votre signalement : ${ref}`,
    "L'équipe ColisConnect",
  ].join("\n");
}

function gabaritRetrait(prenom: string, cause: string, raison: string, ref: string) {
  return [
    `Vous avez retiré votre signalement de litige concernant ${prenom} — « ${cause} ».`,
    "",
    `Raison du retrait : « ${raison} ».`,
    "Ce signalement est retiré des signalements en attente. Vous pouvez le republier ci-dessous.",
    "",
    `Référence de votre signalement : ${ref}`,
    "L'équipe ColisConnect",
  ].join("\n");
}

function gabaritRepublier(prenom: string, cause: string, ref: string) {
  return [
    `Vous avez republié votre signalement de litige concernant ${prenom} — « ${cause} ».`,
    "",
    "Il est de nouveau en attente de vérification par l'équipe ColisConnect.",
    "",
    `Référence de votre signalement : ${ref}`,
    "L'équipe ColisConnect",
  ].join("\n");
}

const CONSIGNE_INITIALE = [
  "Tu es l'équipe ColisConnect (plateforme d'envoi de colis). Tu rédiges le message",
  "officiel adressé au client qui vient d'enregistrer un signalement de litige dans le formulaire.",
  "Règles de forme : vouvoiement, ton calme et professionnel, une seule voix, français correct avec accents et ponctuation.",
  "Commence exactement par « Vous avez enregistré un signalement de litige concernant <PRÉNOM>. »",
  "Puis indique « Faits indiqués : « ... » » en reformulant la cause en une ou deux phrases correctes et neutres.",
  "N'ajoute AUCUN fait ni détail que le client n'a pas écrit. Ne recopie pas ses fautes ; ne l'insulte pas.",
  "Ne qualifie jamais les faits : pas de vol, escroquerie, arnaque, fraude, menteur, coupable, délit, infraction.",
  "Si le client emploie un terme accusatoire, décris uniquement le fait concret sans le qualifier.",
  "Puis indique que vous prenez ce signalement en compte et qu'il sera vérifié par l'équipe avant toute publication éventuelle.",
  "Puis préviens qu'un signalement manifestement faux ou abusif peut entraîner une sanction prévue par les règles de la plateforme.",
  "Ne parle pas de liste, de représailles, de personne à risque, de fichage ni d'innocence à prouver.",
  "Termine par « Référence de votre signalement : <REF> » puis « L'équipe ColisConnect ».",
  "110 mots maximum, pas de titre, pas de liste, pas d'emoji.",
  "Réponds uniquement par le texte du message.",
].join(" ");

const CONSIGNE_RETRAIT = [
  "Tu es l'équipe ColisConnect. Tu rédiges le message officiel adressé au client qui vient",
  "de RETIRER son signalement de litige.",
  "Règles : vouvoiement, ton calme et professionnel, français correct avec accents et ponctuation.",
  "Commence en indiquant qu'il a retiré son signalement concernant <PRÉNOM>.",
  "Rappelle brièvement les faits en les reformulant sans ajouter de fait et sans qualification pénale,",
  "puis cite la raison du retrait écrite par le client (reformulée, neutre, sans la recopier avec ses fautes).",
  "Indique que le signalement est retiré des signalements en attente et qu'il peut le republier.",
  "Ne parle pas de publication de risque, de liste, de représailles ni de personne à risque.",
  "Termine par « Référence de votre signalement : <REF> » puis « L'équipe ColisConnect ».",
  "90 mots maximum, pas de titre, pas de liste, pas d'emoji.",
  "Réponds uniquement par le texte du message.",
].join(" ");

const CONSIGNE_REPUBLIER = [
  "Tu es l'équipe ColisConnect. Tu rédiges le message officiel adressé au client qui vient",
  "de REPUBLIER son signalement de litige.",
  "Règles : vouvoiement, ton calme et professionnel, français correct avec accents et ponctuation.",
  "Indique qu'il a republié son signalement concernant <PRÉNOM> (reformule brièvement",
  "les faits sans ajouter de fait et sans qualification pénale) et qu'il est de nouveau en attente de vérification par l'équipe.",
  "Ne parle pas de publication de risque, de liste, de représailles ni de personne à risque.",
  "Termine par « Référence de votre signalement : <REF> » puis « L'équipe ColisConnect ».",
  "70 mots maximum, pas de titre, pas de liste, pas d'emoji.",
  "Réponds uniquement par le texte du message.",
].join(" ");

async function rediger(admin: any, consigne: string, entree: string, repli: string, ref: string) {
  const { data: conf } = await admin.from("config_ia").select("*").eq("actif", true).maybeSingle();
  if (!conf?.cle) return { texte: repli, par: "gabarit" };
  try {
    const r = await fetch(conf.api_url || "https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${conf.cle}` },
      body: JSON.stringify({
        model: conf.modele || "deepseek-chat",
        temperature: 0.3,
        max_tokens: 400,
        messages: [
          { role: "system", content: consigne },
          { role: "user", content: entree },
        ],
      }),
    });
    const brut = await r.text();
    if (!r.ok) return { texte: repli, par: "gabarit (modele indisponible)" };
    const j = JSON.parse(brut);
    let t = String(j?.choices?.[0]?.message?.content || "").trim();
    if (t.length < 60) return { texte: repli, par: "gabarit (reponse vide)" };
    if (!t.includes(ref)) t += `\n\nRéférence de votre publication : ${ref}\nL'équipe ColisConnect`;
    return { texte: t, par: "deepseek" };
  } catch (_e) {
    return { texte: repli, par: "gabarit (erreur)" };
  }
}

async function filSupport(admin: any, userId: string): Promise<number> {
  const { data: ex } = await admin.from("support_threads").select("id")
    .eq("user_id", userId).eq("source", "support").maybeSingle();
  if (ex) return ex.id;
  const { data: cree, error } = await admin.from("support_threads")
    .insert({ user_id: userId, source: "support", sujet: "Signalement de litige" })
    .select("id").maybeSingle();
  if (error) throw error;
  return cree!.id;
}

async function utilisateur(admin: any, req: Request) {
  const h = req.headers.get("Authorization") || req.headers.get("authorization") || "";
  const token = h.replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) return null;
  return data.user;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const rep = (o: unknown, code = 200) =>
    new Response(JSON.stringify(o), { status: code, headers: { ...CORS, "content-type": "application/json" } });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } });

  try {
    const c = await req.json().catch(() => ({}));
    const action = String(c.action || "").trim().toLowerCase();
    const risqueId = Number(c.risque_id || 0);
    if (!risqueId) return rep({ success: false, erreur: "risque_id requis" }, 400);

    // ── 1) Message initial (trigger apres insertion client) ──
    if (!action) {
      const { data: r, error: er } = await admin.from("personnes_risque")
        .select("id, source, statut, cree_par, nom, prenom, cause")
        .eq("id", risqueId).maybeSingle();
      if (er) throw er;
      if (!r) return rep({ success: false, erreur: "signalement introuvable" }, 404);
      if (r.source !== "client" || !r.cree_par) return rep({ success: false, erreur: "signalement client attendu" }, 422);
      const ref = reference(r.id);
      const { data: deja } = await admin.from("support_messages").select("id")
        .eq("action", "risque").eq("action_ref", String(risqueId)).maybeSingle();
      if (deja) return rep({ success: true, deja: true, risque_id: risqueId, reference: ref });

      const prenom = String((r as any).prenom || r.nom || "cette personne").trim() || "cette personne";
      const repli = gabaritInitial(prenom, r.cause || "", ref);
      const entree = `PRÉNOM public de la personne : ${prenom}\n` +
                     `FAITS bruts écrits par le client (fautes comprises) : ${r.cause || ""}\nRÉFÉRENCE : ${ref}`;
      const redige = await rediger(admin, CONSIGNE_INITIALE, entree, repli, ref);
      const fil = await filSupport(admin, r.cree_par);
      const { error: em } = await admin.from("support_messages").insert({
        thread_id: fil, auteur: "equipe", texte: redige.texte, lu_equipe: true,
        action: "risque", action_ref: String(risqueId),
      });
      if (em) return rep({ success: false, erreur: em.message }, 500);
      await admin.from("support_threads").update({ updated_at: new Date().toISOString() }).eq("id", fil);
      return rep({ success: true, risque_id: risqueId, reference: ref, thread_id: fil, par: redige.par });
    }

    // ── 2/3) Actions du client (authentifie, proprietaire de la publication) ──
    if (action !== "retirer" && action !== "republier") {
      return rep({ success: false, erreur: "action inconnue" }, 400);
    }
    const user = await utilisateur(admin, req);
    if (!user) return rep({ success: false, erreur: "connexion requise" }, 401);

    const { data: r, error: er } = await admin.from("personnes_risque")
      .select("id, source, statut, supprime_par, cree_par, nom, prenom, cause, raison_retrait")
      .eq("id", risqueId).maybeSingle();
    if (er) throw er;
    if (!r) return rep({ success: false, erreur: "signalement introuvable" }, 404);
    if (r.source !== "client" || r.cree_par !== user.id) {
      return rep({ success: false, erreur: "ce signalement ne vous appartient pas" }, 403);
    }
    const ref = reference(r.id);
    const fil = await filSupport(admin, r.cree_par);

    if (action === "retirer") {
      const raison = String(c.raison || "").trim();
      if (raison.length < 5) {
        return rep({ success: false, erreur: "Merci d'indiquer la raison du retrait (au moins 5 caractères)." });
      }
      // 19/12/2026 — publication supprimee par l'admin : le user peut cliquer
      // Retirer, mais l'etat reste celui pose par l'admin (aucun changement de
      // statut ni de supprime_par, aucun bouton Republier).
      if (String(r.supprime_par || "").toLowerCase() === "admin") {
        await admin.from("support_messages").update({ action: null })
          .eq("action_ref", String(risqueId)).in("action", ["risque", "risque_republier"]);
        const texte = `Ce signalement a déjà été retiré par l'équipe ColisConnect. Son état reste « supprimé par l'admin » et ne peut pas être changé.\n\nRéférence de votre signalement : ${ref}\nL'équipe ColisConnect`;
        const { error: em } = await admin.from("support_messages").insert({
          thread_id: fil, auteur: "equipe", texte, lu_equipe: true,
        });
        if (em) return rep({ success: false, erreur: em.message }, 500);
        await admin.from("support_threads").update({ updated_at: new Date().toISOString() }).eq("id", fil);
        return rep({ success: true, action: "retirer", risque_id: risqueId, reference: ref,
                     statut: "annule", supprime_par: "admin", inchange: true });
      }
      if (!["en_attente", "confirme"].includes(String(r.statut))) {
        return rep({ success: false, erreur: "Ce signalement est déjà retiré." });
      }
      const { error: eu } = await admin.from("personnes_risque").update({
        statut: "annule", supprime_par: "user", raison_retrait: raison,
        traite_le: new Date().toISOString(), traite_par: null,
      }).eq("id", risqueId);
      if (eu) throw eu;
      // Les boutons des anciens messages de CETTE publication disparaissent.
      await admin.from("support_messages").update({ action: null })
        .eq("action_ref", String(risqueId)).in("action", ["risque", "risque_republier"]);
      const prenom = String((r as any).prenom || r.nom || "cette personne").trim() || "cette personne";
      const repli = gabaritRetrait(prenom, r.cause || "", raison, ref);
      const entree = `PRÉNOM public de la personne : ${prenom}\n` +
                     `FAITS bruts écrits par le client (fautes comprises) : ${r.cause || ""}\n` +
                     `RAISON DU RETRAIT écrite par le client : ${raison}\nRÉFÉRENCE : ${ref}`;
      const redige = await rediger(admin, CONSIGNE_RETRAIT, entree, repli, ref);
      const { error: em } = await admin.from("support_messages").insert({
        thread_id: fil, auteur: "equipe", texte: redige.texte, lu_equipe: true,
        action: "risque_republier", action_ref: String(risqueId),
      });
      if (em) return rep({ success: false, erreur: em.message }, 500);
      await admin.from("support_threads").update({ updated_at: new Date().toISOString() }).eq("id", fil);
      return rep({ success: true, action: "retirer", risque_id: risqueId, reference: ref, statut: "annule", supprime_par: "user", par: redige.par });
    }

    // action === "republier" : MEME publication (meme id) remise en attente.
    if (String(r.statut) !== "annule") {
      return rep({ success: false, erreur: "Ce signalement n'est pas retiré." });
    }
    // 19/12/2026 — une suppression posee par l'admin ne peut jamais etre levee
    // par le user (quel que soit le bouton sur lequel il appuie).
    if (String(r.supprime_par || "").toLowerCase() === "admin") {
      return rep({ success: false, erreur: "Ce signalement a été retiré par l'équipe ColisConnect : il ne peut pas être republié." });
    }
    const { error: eu } = await admin.from("personnes_risque").update({
      statut: "en_attente", supprime_par: null, traite_le: null, traite_par: null, raison_retrait: null,
    }).eq("id", risqueId);
    if (eu) throw eu;
    await admin.from("support_messages").update({ action: null })
      .eq("action_ref", String(risqueId)).in("action", ["risque", "risque_republier"]);
    const prenom = String((r as any).prenom || r.nom || "cette personne").trim() || "cette personne";
    const repli = gabaritRepublier(prenom, r.cause || "", ref);
    const entree = `PRÉNOM public de la personne : ${prenom}\n` +
                   `FAITS bruts écrits par le client (fautes comprises) : ${r.cause || ""}\nRÉFÉRENCE : ${ref}`;
    const redige = await rediger(admin, CONSIGNE_REPUBLIER, entree, repli, ref);
    const { error: em } = await admin.from("support_messages").insert({
      thread_id: fil, auteur: "equipe", texte: redige.texte, lu_equipe: true,
      action: "risque", action_ref: String(risqueId),
    });
    if (em) return rep({ success: false, erreur: em.message }, 500);
    await admin.from("support_threads").update({ updated_at: new Date().toISOString() }).eq("id", fil);
    return rep({ success: true, action: "republier", risque_id: risqueId, reference: ref, statut: "en_attente", par: redige.par });
  } catch (e) {
    return rep({ success: false, erreur: String((e as Error)?.message || e) }, 500);
  }
});
