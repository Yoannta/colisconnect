import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

// traiter-litige — contacte LA PERSONNE CONCERNEE par un litige.
// Entree : { litige_id } ou { cible_id }. Fait, en une fois :
//   1. accusation dans le chat support de la personne concernee ;
//   2. reponse au client qui a signale + bouton « Retirer ma plainte » ;
//   3. litige -> « contacte », trace du mail en « en_attente ».
// Le mail n'est pas envoye ici (l'import SMTP faisait echouer la fonction en 503) :
// l'outil tools/traiter_litige.py l'expedie puis confirme via
// { marquer_envoi: <trace_id>, statut: "envoye", fournisseur: "..." }.

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const DELAI = 4;

function accusation(nomSignaleur: string, motif: string, reference: string) {
  // Repli (modele indisponible) : ton neutre, sans fichage ni innocence a prouver.
  return [
    `Le client ${nomSignaleur} a signalé un litige à votre sujet.`,
    "",
    `Motif indiqué par le client : « ${motif} »`,
    "",
    `Veuillez nous faire part de votre version des faits dans un délai maximal de ${DELAI} jours.`,
    "Sans réponse de votre part, votre compte sera suspendu et un signalement de litige",
    "sera examiné par l'équipe ColisConnect.",
    "",
    `Référence du litige : ${reference}`,
    "L'équipe ColisConnect",
  ].join("\n");
}

function reponseAccuse(nomCible: string) {
  return [
    `Ok. Nous ferons notre maximum pour entrer en contact avec ${nomCible}.`,
    `Nous vous ferons un retour d'ici ${DELAI} jours.`,
    "",
    "Si vous voulez retirer votre plainte, vous pouvez aussi cliquer sur le bouton ci-dessous.",
  ].join("\n");
}

async function filDe(admin: any, userId: string, litigeId?: number): Promise<number> {
  // 1. le fil de CE litige (cree par le trigger a l'insertion du signalement)
  if (litigeId) {
    const { data: filLitige } = await admin.from("support_threads").select("id")
      .eq("user_id", userId).eq("litige_id", litigeId).maybeSingle();
    if (filLitige) return filLitige.id;
  }
  // 2. sinon le fil support de la personne
  const { data: ex } = await admin.from("support_threads").select("id")
    .eq("user_id", userId).eq("source", "support").maybeSingle();
  if (ex) return ex.id;
  const { data: cree, error } = await admin.from("support_threads")
    .insert({ user_id: userId, source: "support", sujet: "Litige" }).select("id").maybeSingle();
  if (error) throw error;
  return cree!.id;
}


// ————— rédaction par le modèle —————
// Le motif saisi par le client est brut (« il a voler mon colis »). On demande au modèle
// de le REFORMULER en phrase correcte et neutre, sans ajouter de fait. En cas d'échec
// (clé absente, panne, réponse vide), on retombe sur un texte propre qui CITE le motif
// au lieu de le coller dans une phrase : c'est moins fluide, jamais fautif.
const CONSIGNE = [
  "Tu es l'équipe ColisConnect (plateforme d'envoi de colis). Tu rédiges le message",
  "officiel adressé à une personne concernée par un signalement de litige.",
  "Règles : vouvoiement, ton calme et professionnel, une seule voix, français correct avec accents et ponctuation.",
  "Commence exactement par « Le client <NOM> a signalé un litige à votre sujet. » puis reformule le motif",
  "en deux phrases maximum, correctes et neutres. N'ajoute AUCUN fait ni détail que le",
  "client n'a pas écrit. Ne recopie pas ses fautes ; ne l'insulte pas. Si le motif est",
  "vague, reste général.",
  "Ne qualifie jamais les faits : pas de vol, escroquerie, arnaque, fraude, menteur, coupable, délit, infraction.",
  "Si le client emploie un terme accusatoire, décris uniquement le fait concret sans le qualifier.",
  "Puis demande sa version des faits sous 4 jours maximum.",
  "Puis indique que sans réponse de sa part, son compte sera suspendu et qu'un signalement de litige",
  "sera examiné par l'équipe ColisConnect.",
  "Ne parle pas de fichier, de fichage, de personne à risque, ni d'innocence à prouver.",
  "Termine par « Référence du litige : <REF> » puis « L'équipe ColisConnect ».",
  "110 mots maximum, pas de titre, pas de liste, pas d'emoji.",
  "Réponds uniquement par le texte du message.",
].join(" ");

async function rediger(admin: any, nomSignaleur: string, motif: string, reference: string) {
  const repli = accusation(nomSignaleur, motif, reference);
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
          { role: "system", content: conf.consigne || CONSIGNE },
          { role: "user", content:
              `NOM du client qui signale : ${nomSignaleur}\n` +
              `MOTIF brut écrit par le client (fautes comprises) : ${motif}\n` +
              `RÉFÉRENCE : ${reference}` },
        ],
      }),
    });
    const brut = await r.text();
    if (!r.ok) return { texte: repli, par: "gabarit (modele indisponible)" };
    const j = JSON.parse(brut);
    const t = String(j?.choices?.[0]?.message?.content || "").trim();
    if (t.length < 80) return { texte: repli, par: "gabarit (reponse vide)" };
    return { texte: t, par: "deepseek" };
  } catch (_e) {
    return { texte: repli, par: "gabarit (erreur)" };
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const rep = (o: unknown, code = 200) =>
    new Response(JSON.stringify(o), { status: code, headers: { ...CORS, "content-type": "application/json" } });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } });

  try {
    const c = await req.json().catch(() => ({}));

    if (c.marquer_envoi) {
      const maj: Record<string, unknown> = { statut: c.statut || "envoye" };
      if (c.fournisseur) maj.fournisseur = c.fournisseur;
      if (c.erreur) maj.erreur = String(c.erreur).slice(0, 400);
      if ((c.statut || "envoye") === "envoye") maj.envoye_le = new Date().toISOString();
      const { error } = await admin.from("envois_mail").update(maj).eq("id", c.marquer_envoi);
      if (error) return rep({ success: false, erreur: error.message }, 500);
      return rep({ success: true, trace: c.marquer_envoi, statut: maj.statut });
    }

    if (!c.litige_id && !c.cible_id) return rep({ success: false, erreur: "litige_id ou cible_id requis" }, 400);

    let q = admin.from("litiges").select("id, cible_id, cible_nom, signale_par, signale_par_email, message, statut");
    q = c.litige_id
      ? q.eq("id", c.litige_id)
      : q.eq("cible_id", c.cible_id).neq("statut", "retire").order("id", { ascending: false }).limit(1);
    const { data: res, error } = await q;
    if (error) throw error;
    const litige = Array.isArray(res) ? res[0] : res;
    if (!litige) return rep({ success: false, erreur: "aucun litige pour cette personne" }, 404);
    if (!litige.cible_id) return rep({ success: false, erreur: "litige sans personne concernee" }, 422);
    // deja traite (par le trigger ou par un outil) : on ne poste pas une deuxieme fois
    if (["contacte", "retire"].includes(String(litige.statut))) {
      return rep({ success: true, deja: true, litige: { id: litige.id, statut: litige.statut } });
    }

    let nomCible = litige.cible_nom || "";
    let mailCible = "";
    const { data: pC } = await admin.from("profiles").select("full_name, email")
      .eq("id", litige.cible_id).maybeSingle();
    if (pC) { nomCible = nomCible || pC.full_name || ""; mailCible = String(pC.email || "").trim(); }

    let nomSignaleur = litige.signale_par_email || "un client";
    if (litige.signale_par) {
      const { data: pS } = await admin.from("profiles").select("full_name, email")
        .eq("id", litige.signale_par).maybeSingle();
      nomSignaleur = pS?.full_name || pS?.email || nomSignaleur;
    }

    const reference = `LIT-${String(litige.id).padStart(5, "0")}`;
    const redige = await rediger(admin, nomSignaleur, litige.message || "", reference);
    const texte = redige.texte;
    const sujet = "ColisConnect — un litige vous concerne";

    const filCible = await filDe(admin, litige.cible_id, litige.id);
    await admin.from("support_messages").insert({
      thread_id: filCible, auteur: "equipe", texte, lu_equipe: true,
    });
    await admin.from("support_threads").update({ updated_at: new Date().toISOString() }).eq("id", filCible);

    const { data: trace } = await admin.from("envois_mail").insert({
      litige_id: litige.id, destinataire: mailCible || "(aucune adresse)",
      destinataire_nom: nomCible || null, sujet, corps: texte, canal: "email",
      statut: mailCible ? "en_attente" : "echec",
      erreur: mailCible ? null : "aucune adresse mail sur le compte",
    }).select("id").maybeSingle();

    await admin.from("envois_mail").insert({
      litige_id: litige.id, destinataire: nomCible || String(litige.cible_id),
      destinataire_nom: nomCible || null, sujet: "Message dans le chat support",
      corps: texte, canal: "chat", statut: "envoye", fournisseur: "colisconnect",
      envoye_le: new Date().toISOString(),
    });

    let filSignaleur: number | null = null;
    if (litige.signale_par) {
      filSignaleur = await filDe(admin, litige.signale_par, litige.id);
      await admin.from("support_messages").insert({
        thread_id: filSignaleur, auteur: "equipe", texte: reponseAccuse(nomCible || "cette personne"),
        lu_equipe: true, action: "retirer_plainte", action_ref: String(litige.id),
      });
      await admin.from("support_threads").update({ updated_at: new Date().toISOString() }).eq("id", filSignaleur);
    }

    const contacteLe = new Date().toISOString();
    await admin.from("litiges").update({ statut: "contacte", contacte_le: contacteLe })
      .eq("id", litige.id);

    // Le chrono de 4 jours DEMARRE ici, au moment du message (15/12/2026).
    // Il vit en base (suspensions_litige) : il resiste a un rafraichissement,
    // a une deconnexion, a un changement d'appareil. Si l'appel echoue, le
    // litige reste « contacte » sans chrono : aucune suspension surprise.
    let suspension: unknown = null;
    {
      const { data: s, error: es } = await admin.rpc("cc_suspension_ouvrir", {
        p_litige: litige.id, p_debut: contacteLe,
      });
      if (es) console.error("cc_suspension_ouvrir:", es.message);
      else suspension = s;
    }

    return rep({
      success: true,
      litige: { id: litige.id, reference, statut: "contacte" },
      suspension,
      personne: { id: litige.cible_id, nom: nomCible, mail: mailCible || null },
      signaleur: { id: litige.signale_par, nom: nomSignaleur },
      chat_concerned: filCible, chat_signaleur: filSignaleur,
      mail: { a_envoyer: Boolean(mailCible), destinataire: mailCible || null, sujet,
              trace_id: trace?.id ?? null },
      message: texte,
      redige_par: redige.par,
    });
  } catch (e) {
    console.error("traiter-litige:", e);
    return rep({ success: false, erreur: String((e as Error)?.message || e) }, 500);
  }
});
