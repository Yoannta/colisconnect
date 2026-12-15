import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

// retirer-plainte — le client qui a signalé retire sa plainte depuis son chat.
//
// Entrée : { litige_id, raison } avec le jeton du client (Authorization: Bearer ...).
//
// Ce qui se passe, dans l'ordre :
//   1. seul celui qui a signalé peut retirer (403 sinon) ;
//   2. la raison est exigée (elle est enregistrée dans litiges.raison_retrait) ;
//   3. litige -> « retire » ;
//   4. message au plaignant : sa plainte est retirée ;
//   5. message à la personne concernée : « <nom> a retiré sa plainte. Voulez-vous
//      porter plainte en retour ? » avec un BOUTON qui ouvre le formulaire de
//      signalement (raison + contact facultatif) ;
//   6. si son compte était suspendu, il est réactivé et le message le dit.

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const MIN_RAISON = 10;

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

    const { litige_id, raison } = await req.json().catch(() => ({}));
    if (!litige_id) return rep({ success: false, erreur: "litige_id requis" }, 400);
    const motifRetrait = String(raison || "").trim();
    if (motifRetrait.length < MIN_RAISON) {
      return rep({ success: false, erreur: `Expliquez en quelques mots pourquoi vous retirez votre plainte (au moins ${MIN_RAISON} caractères).` }, 400);
    }

    const { data: litige, error } = await admin.from("litiges")
      .select("id, cible_id, cible_nom, signale_par, statut").eq("id", litige_id).maybeSingle();
    if (error) throw error;
    if (!litige) return rep({ success: false, erreur: "litige introuvable" }, 404);
    if (String(litige.signale_par) !== String(qui.user.id)) {
      return rep({ success: false, erreur: "seule la personne qui a signale peut retirer sa plainte" }, 403);
    }
    if (litige.statut === "retire") return rep({ success: true, deja: true, statut: "retire" });

    // noms
    let nomPlaignant = "Le client";
    const { data: pSig } = await admin.from("profiles").select("full_name, email")
      .eq("id", litige.signale_par).maybeSingle();
    nomPlaignant = pSig?.full_name || pSig?.email || nomPlaignant;

    // 3. etat du litige
    await admin.from("litiges").update({
      statut: "retire", traite_le: new Date().toISOString(), retire_le: new Date().toISOString(),
      raison_retrait: motifRetrait,
    }).eq("id", litige.id);

    // 3 bis. le chrono de 4 jours s'arrete, ou la suspension tombe (15/12/2026).
    // `suspendu_etait` = la personne etait-elle suspendue PAR CE LITIGE (pas un
    // bannissement manuel de l'admin, qui lui reste en place).
    let suspenduEtait = false;
    {
      const { data: s } = await admin.from("suspensions_litige")
        .select("id, statut").eq("litige_id", litige.id).maybeSingle();
      if (s) {
        suspenduEtait = s.statut === "suspendu";
        await admin.rpc("cc_suspension_retrait_plainte", { p_litige: litige.id });
        if (suspenduEtait) {
          await admin.from("profiles").update({ is_active: true }).eq("id", litige.cible_id);
        }
      }
    }

    // 4. le plaignant
    const { data: filSig } = await admin.from("support_threads").select("id")
      .eq("user_id", litige.signale_par).eq("source", "support").maybeSingle();
    if (filSig) {
      await admin.from("support_messages").insert({
        thread_id: filSig.id, auteur: "equipe", lu_equipe: true,
        texte: "Votre plainte a bien été retirée. Le dossier est classé.\n" +
          `Raison enregistrée : « ${motifRetrait} »`,
      });
    }

    // 5. la personne concernee : retrait + proposition de porter plainte en retour
    let desuspendu = false;
    if (litige.cible_id) {
      const { data: filCible } = await admin.from("support_threads").select("id")
        .eq("user_id", litige.cible_id).eq("source", "support").maybeSingle();

      // etait-elle suspendue ? (le 4e jour sans reponse peut l'avoir ete)
      const { data: pCible } = await admin.from("profiles").select("is_active")
        .eq("id", litige.cible_id).maybeSingle();
      if (pCible && pCible.is_active === false) {
        await admin.from("profiles").update({ is_active: true }).eq("id", litige.cible_id);
        desuspendu = true;
      }

      const texte = [
        `${nomPlaignant} a retiré sa plainte.`,
        desuspendu ? "Votre compte est désuspendu." : "",
        "",
        "Voulez-vous porter plainte en retour ?",
        "Si oui, cliquez sur le bouton ci-dessous : dites-nous ce qui s'est passé,",
        "nous traiterons votre signalement de la même façon.",
      ].filter((l) => l !== "").join("\n");

      if (filCible) {
        await admin.from("support_messages").insert({
          thread_id: filCible.id, auteur: "equipe", lu_equipe: true, texte,
          action: "porter_plainte", action_ref: String(litige.id), action_cible: litige.signale_par,
        });
      } else {
        // pas encore de conversation : on en ouvre une pour que le message existe
        const { data: cree } = await admin.from("support_threads")
          .insert({ user_id: litige.cible_id, source: "support", sujet: "Litige" })
          .select("id").maybeSingle();
        if (cree) {
          await admin.from("support_messages").insert({
            thread_id: cree.id, auteur: "equipe", lu_equipe: true, texte,
            action: "porter_plainte", action_ref: String(litige.id), action_cible: litige.signale_par,
          });
        }
      }
    }

    return rep({ success: true, statut: "retire", desuspendu });
  } catch (e) {
    console.error("retirer-plainte:", e);
    return rep({ success: false, erreur: String((e as Error)?.message || e) }, 500);
  }
});
