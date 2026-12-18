import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

// risque-message — message support automatique apres publication d'une personne a risque.
// Entree : { risque_id }. Appele par le trigger trg_risque_message_auto (source=client).
//   1. relit la publication personnes_risque ;
//   2. redige le message par LIA (meme modele/config_ia que traiter-litige, consigne dediee) ;
//   3. l'insere dans le fil support unique du client avec
//      action='risque' + action_ref=String(risque_id) -> 2 boutons lies a CETTE publication.

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function reference(id: number) {
  return "RIS-" + String(id).padStart(5, "0");
}

// Repli si le modele est indisponible : texte propre, qui cite le motif.
function gabarit(nom: string, cause: string, ref: string) {
  return [
    `Vous avez indiqué que ${nom} — « ${cause} » — est une personne à risque.`,
    "",
    "Nous prenons cela en compte et nous contacterons cette personne avant tout ajout à la liste.",
    "Si cette personne prouve que ce que vous dites est faux, vous subirez des représailles",
    "qui pourront aller jusqu'à votre bannissement de la plateforme.",
    "",
    `Référence de votre publication : ${ref}`,
    "L'équipe ColisConnect",
  ].join("\n");
}

const CONSIGNE_RISQUE = [
  "Tu es l'équipe ColisConnect (plateforme d'envoi de colis). Tu rédiges le message",
  "officiel adressé au client qui vient d'indiquer une personne à risque dans le formulaire.",
  "Règles de forme : vouvoiement, ton calme et professionnel, une seule voix.",
  "Commence exactement par « Vous avez indiqué que <NOM> ... » en reformulant la cause",
  "en une ou deux phrases correctes et neutres. N'ajoute AUCUN fait ni détail que le",
  "client n'a pas écrit. Ne recopie pas ses fautes ; ne l'insulte pas.",
  "Puis indique que vous prenez cela en compte et que vous contacterons cette personne avant",
  "tout ajout à la liste (écris « nous contacterons cette personne avant tout ajout à la liste »).",
  "Puis préviens que si cette personne prouve que ce que le client dit est faux, le client",
  "subira des représailles pouvant aller jusqu'au bannissement de la plateforme.",
  "Termine par « Référence de votre publication : <REF> » puis « L'équipe ColisConnect ».",
  "110 mots maximum, pas de titre, pas de liste, pas d'émoji.",
  "Réponds uniquement par le texte du message.",
].join(" ");

async function rediger(admin: any, nom: string, cause: string, ref: string) {
  const repli = gabarit(nom, cause, ref);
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
          { role: "system", content: CONSIGNE_RISQUE },
          { role: "user", content:
              `NOM de la personne indiquée : ${nom}\n` +
              `CAUSE écrite par le client (fautes comprises) : ${cause}\n` +
              `REFERENCE : ${ref}` },
        ],
      }),
    });
    const brut = await r.text();
    if (!r.ok) return { texte: repli, par: "gabarit (modele indisponible)" };
    const j = JSON.parse(brut);
    let t = String(j?.choices?.[0]?.message?.content || "").trim();
    if (t.length < 80) return { texte: repli, par: "gabarit (reponse vide)" };
    if (!t.includes(ref)) {
      t += `\n\nRéférence de votre publication : ${ref}\nL'équipe ColisConnect`;
    }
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
    .insert({ user_id: userId, source: "support", sujet: "Signalement personne à risque" })
    .select("id").maybeSingle();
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
    const risqueId = Number(c.risque_id || 0);
    if (!risqueId) return rep({ success: false, erreur: "risque_id requis" }, 400);

    const { data: r, error: er } = await admin.from("personnes_risque")
      .select("id, source, statut, cree_par, nom, cause")
      .eq("id", risqueId).maybeSingle();
    if (er) throw er;
    if (!r) return rep({ success: false, erreur: "publication introuvable" }, 404);
    if (r.source !== "client" || !r.cree_par) return rep({ success: false, erreur: "publication client attendue" }, 422);

    const ref = reference(r.id);
    // idempotent : un seul message par publication
    const { data: deja } = await admin.from("support_messages").select("id")
      .eq("action", "risque").eq("action_ref", String(risqueId)).maybeSingle();
    if (deja) return rep({ success: true, deja: true, risque_id: risqueId, reference: ref });

    const redige = await rediger(admin, r.nom || "cette personne", r.cause || "", ref);
    const fil = await filSupport(admin, r.cree_par);
    const { error: em } = await admin.from("support_messages").insert({
      thread_id: fil, auteur: "equipe", texte: redige.texte, lu_equipe: true,
      action: "risque", action_ref: String(risqueId),
    });
    if (em) return rep({ success: false, erreur: em.message }, 500);
    await admin.from("support_threads").update({ updated_at: new Date().toISOString() }).eq("id", fil);

    return rep({ success: true, risque_id: risqueId, reference: ref, thread_id: fil, par: redige.par });
  } catch (e) {
    return rep({ success: false, erreur: String((e as Error)?.message || e) }, 500);
  }
});
