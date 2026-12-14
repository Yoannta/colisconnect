import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

// envoyer-mail — prévenir la personne qu'un litige la concerne (canal mail).
// Secrets Supabase : BREVO_API_KEY (recommandé) ou RESEND_API_KEY, MAIL_EXPEDITEUR,
// MAIL_EXPEDITEUR_NOM. Sans clé, la fonction ne casse pas : elle enregistre
// « non_configure » dans envois_mail et le dit dans sa réponse.
// Chaque appel laisse une trace : c'est la preuve d'envoi (utile pour la suspension).

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const DELAI = 4;
const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function composer(nom: string, reference: string, motif: string, date: string) {
  const sujet = "ColisConnect — un litige vous concerne";
  const texte = [
    `Bonjour ${nom},`,
    "",
    "Un signalement a été déposé sur ColisConnect et vous concerne.",
    `Référence du litige : ${reference}`,
    `Signalé le : ${date}`,
    "",
    "Motif indiqué :",
    `« ${String(motif).replace(/\s+/g, " ").trim()} »`,
    "",
    `Répondez sous ${DELAI} jours depuis votre espace ColisConnect (Messages → « Équipe`,
    "ColisConnect »), ou simplement en répondant à ce mail.",
    "",
    "Sans réponse dans ce délai, votre compte sera signalé comme « à risque » et suspendu,",
    "conformément aux règles acceptées à l'inscription. Si ce signalement est une erreur,",
    "dites-le : la réponse suffit à suspendre le délai.",
    "",
    "L'équipe ColisConnect",
  ].join("\n");
  const html = `<div style="font-family:system-ui,sans-serif;max-width:560px;margin:auto;padding:22px">
<h2 style="color:#b26a00;margin:0 0 4px">Un litige vous concerne</h2>
<p style="color:#777;font-size:13px;margin:0 0 16px">ColisConnect — message automatique</p>
<p>Bonjour ${esc(nom)},</p>
<p>Un signalement a été déposé sur ColisConnect et vous concerne.</p>
<p><strong>Référence :</strong> ${esc(reference)}<br><strong>Signalé le :</strong> ${esc(date)}</p>
<p style="color:#777;font-size:13px;margin-bottom:4px">Motif indiqué</p>
<blockquote style="margin:0 0 16px;padding:10px 14px;background:#f6f6f6;border-left:3px solid #b26a00">
${esc(motif)}</blockquote>
<p><strong>Répondez sous ${DELAI} jours</strong> depuis votre espace ColisConnect
(Messages → « Équipe ColisConnect »), ou en répondant à ce mail.</p>
<p style="font-size:13px;color:#555">Sans réponse dans ce délai, votre compte sera signalé comme
« à risque » et suspendu, conformément aux règles acceptées à l'inscription.</p>
<p style="color:#777;font-size:12.5px;margin-top:16px">L'équipe ColisConnect</p></div>`;
  return { sujet, texte, html };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const rep = (o: unknown, code = 200) =>
    new Response(JSON.stringify(o), { status: code, headers: { ...CORS, "content-type": "application/json" } });

  try {
    const { litige_id, destinataire, apercu } = await req.json().catch(() => ({}));
    if (!litige_id) return rep({ success: false, erreur: "litige_id manquant" }, 400);

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false } });

    const { data: litige, error } = await admin.from("litiges")
      .select("id, cible_id, cible_nom, message, created_at").eq("id", litige_id).maybeSingle();
    if (error) throw error;
    if (!litige) return rep({ success: false, erreur: "litige introuvable" }, 404);

    let vers = String(destinataire || "").trim();
    let nom = litige.cible_nom || "";
    if (!vers && litige.cible_id) {
      const { data: p } = await admin.from("profiles").select("email, full_name")
        .eq("id", litige.cible_id).maybeSingle();
      vers = String(p?.email || "").trim();
      nom = nom || p?.full_name || "";
    }
    if (!vers) return rep({ success: false, erreur: "aucune adresse mail pour cette personne" }, 422);

    const reference = `LIT-${String(litige.id).padStart(5, "0")}`;
    const date = new Date(litige.created_at).toLocaleString("fr-FR",
      { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
    const { sujet, texte, html } = composer(nom || "Madame, Monsieur", reference, litige.message || "", date);

    if (apercu) return rep({ success: true, apercu: true, destinataire: vers, sujet, texte });

    const de = Deno.env.get("MAIL_EXPEDITEUR") || "";
    const deNom = Deno.env.get("MAIL_EXPEDITEUR_NOM") || "ColisConnect";
    const brevo = Deno.env.get("BREVO_API_KEY") || "";
    const resend = Deno.env.get("RESEND_API_KEY") || "";
    let res: { ok: boolean; fournisseur?: string; id?: string | null; erreur?: string };

    if (!brevo && !resend) {
      res = { ok: false, erreur: "aucun fournisseur configuré (BREVO_API_KEY / RESEND_API_KEY)" };
    } else if (!de) {
      res = { ok: false, erreur: "MAIL_EXPEDITEUR absent (adresse d'envoi non vérifiée)" };
    } else if (brevo) {
      const r = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": brevo, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ sender: { email: de, name: deNom }, to: [{ email: vers }],
                               subject: sujet, textContent: texte, htmlContent: html }),
      });
      const t = await r.text();
      let id: string | null = null;
      try { id = JSON.parse(t).messageId ?? null; } catch { /* ignore */ }
      res = r.ok ? { ok: true, fournisseur: "brevo", id } : { ok: false, erreur: `brevo ${r.status}: ${t.slice(0, 280)}` };
    } else {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resend}`, "content-type": "application/json" },
        body: JSON.stringify({ from: `${deNom} <${de}>`, to: [vers], subject: sujet, text: texte, html }),
      });
      const t = await r.text();
      let id: string | null = null;
      try { id = JSON.parse(t).id ?? null; } catch { /* ignore */ }
      res = r.ok ? { ok: true, fournisseur: "resend", id } : { ok: false, erreur: `resend ${r.status}: ${t.slice(0, 280)}` };
    }

    await admin.from("envois_mail").insert({
      litige_id: litige.id, destinataire: vers, destinataire_nom: nom || null,
      sujet, corps: texte, canal: "email",
      statut: res.ok ? "envoye" : (brevo || resend ? "echec" : "non_configure"),
      fournisseur: res.fournisseur || (brevo ? "brevo" : resend ? "resend" : null),
      id_fournisseur: res.id || null, erreur: res.ok ? null : res.erreur || null,
      envoye_le: res.ok ? new Date().toISOString() : null,
    });

    return rep({ success: res.ok, destinataire: vers, fournisseur: res.fournisseur || null,
                 erreur: res.ok ? null : res.erreur || null });
  } catch (e) {
    console.error("envoyer-mail:", e);
    return rep({ success: false, erreur: String((e as Error)?.message || e) }, 500);
  }
});
