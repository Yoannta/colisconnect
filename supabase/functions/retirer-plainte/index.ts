import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

// retirer-plainte — le client qui a signalé retire sa plainte depuis son chat.
//
// Entrée : { litige_id } avec le jeton du client (Authorization: Bearer ...).
// Vérifie que l'appelant EST bien celui qui a signalé, passe le litige en « retire »,
// et laisse un message dans les deux conversations (la sienne et celle de la personne
// concernée) pour que personne ne reste suspendu pour une affaire classée.

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const rep = (o: unknown, code = 200) =>
    new Response(JSON.stringify(o), { status: code, headers: { ...CORS, "content-type": "application/json" } });

  try {
    const jeton = (req.headers.get("Authorization") || "").replace("Bearer ", "").trim();
    if (!jeton) return rep({ success: false, erreur: "jeton manquant" }, 401);

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false } });
    const { data: qui, error: e1 } = await admin.auth.getUser(jeton);
    if (e1 || !qui?.user) return rep({ success: false, erreur: "session invalide" }, 401);

    const { litige_id } = await req.json().catch(() => ({}));
    if (!litige_id) return rep({ success: false, erreur: "litige_id requis" }, 400);

    const { data: litige, error } = await admin.from("litiges")
      .select("id, cible_id, cible_nom, signale_par, statut").eq("id", litige_id).maybeSingle();
    if (error) throw error;
    if (!litige) return rep({ success: false, erreur: "litige introuvable" }, 404);
    if (String(litige.signale_par) !== String(qui.user.id)) {
      return rep({ success: false, erreur: "seule la personne qui a signalé peut retirer sa plainte" }, 403);
    }
    if (litige.statut === "retire") return rep({ success: true, deja: true, statut: "retire" });

    await admin.from("litiges").update({ statut: "retire", traite_le: new Date().toISOString() })
      .eq("id", litige.id);

    const texte = "Votre plainte a bien été retirée. Le dossier est classé et la personne concernée " +
      "n'est plus considérée comme à risque.";

    // sa conversation
    const { data: filSig } = await admin.from("support_threads").select("id")
      .eq("user_id", litige.signale_par).eq("source", "support").maybeSingle();
    if (filSig) {
      await admin.from("support_messages").insert({
        thread_id: filSig.id, auteur: "equipe", texte, lu_equipe: true,
      });
    }

    // la conversation de la personne concernée (elle doit le savoir)
    if (litige.cible_id) {
      const { data: filCible } = await admin.from("support_threads").select("id")
        .eq("user_id", litige.cible_id).eq("source", "support").maybeSingle();
      if (filCible) {
        await admin.from("support_messages").insert({
          thread_id: filCible.id, auteur: "equipe", lu_equipe: true,
          texte: "Bonne nouvelle : la plainte déposée à votre sujet a été retirée. " +
            "Le dossier est classé et aucune suspension ne s'applique.",
        });
      }
    }

    return rep({ success: true, statut: "retire" });
  } catch (e) {
    console.error("retirer-plainte:", e);
    return rep({ success: false, erreur: String((e as Error)?.message || e) }, 500);
  }
});
