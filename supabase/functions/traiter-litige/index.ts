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
  return [
    `Le client ${nomSignaleur} vous accuse d'avoir fait : ${motif}`,
    "",
    `Veuillez nous faire part de votre version des faits dans un delai maximal de ${DELAI} jours`,
    "apres ce message.",
    "",
    "Si nous n'avons pas de reponse dans ce delai, votre compte sera suspendu et vous serez",
    "fiche comme personne a risque sur la plateforme, jusqu'a ce que vous prouviez votre",
    "innocence.",
    "",
    `Reference du litige : ${reference}`,
    "",
    "L'equipe ColisConnect",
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
    const texte = accusation(nomSignaleur, litige.message || "", reference);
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

    await admin.from("litiges").update({ statut: "contacte", contacte_le: new Date().toISOString() })
      .eq("id", litige.id);

    return rep({
      success: true,
      litige: { id: litige.id, reference, statut: "contacte" },
      personne: { id: litige.cible_id, nom: nomCible, mail: mailCible || null },
      signaleur: { id: litige.signale_par, nom: nomSignaleur },
      chat_concerned: filCible, chat_signaleur: filSignaleur,
      mail: { a_envoyer: Boolean(mailCible), destinataire: mailCible || null, sujet,
              trace_id: trace?.id ?? null },
      message: texte,
    });
  } catch (e) {
    console.error("traiter-litige:", e);
    return rep({ success: false, erreur: String((e as Error)?.message || e) }, 500);
  }
});
