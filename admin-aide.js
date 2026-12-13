/**
 * admin-aide.js — section « Aide utilisateurs » du panneau admin.
 *
 * Une ligne par conversation : nom, identifiant, mail, numéro, dernier message, et
 * le nombre de messages non lus. Un clic ouvre la conversation dans la même page ;
 * on lit, on répond, la réponse apparaît chez le client dans la fenêtre Support du
 * chat.
 *
 * Les litiges arrivent ici aussi (source = 'litige') : ils gardent leur format
 * (« Signalement de litige » + personne concernée + auteur + texte), pour qu'on
 * sache d'où ça vient sans ouvrir autre chose.
 *
 * Toutes les lectures passent par la RPC `support_inbox()`, qui rend zéro ligne à
 * qui n'est pas admin.
 */
(function () {
    "use strict";

    var el = function (id) { return document.getElementById(id); };
    var etat = { lignes: [], fil: null };

    function bd() { return window.ccSupabase; }

    function echappe(t) {
        return String(t == null ? "" : t)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    function quand(iso) {
        var d = new Date(iso);
        if (isNaN(d.getTime())) return "";
        return d.toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    }

    function pastille(n) {
        return n > 0 ? '<span class="notif-bubble">' + n + '</span>' : "";
    }

    /* ---------- la liste ---------- */
    function chargerListe() {
        var zone = el("admin-aide-liste");
        if (zone) zone.innerHTML = '<div class="admin-empty">Chargement…</div>';
        return bd().rpc("support_inbox").then(function (r) {
            if (r.error) throw r.error;
            etat.lignes = r.data || [];
            peindreListe();
            majBadge();
        }).catch(function (e) {
            console.error("[aide] liste impossible :", e);
            if (zone) zone.innerHTML = '<div class="admin-empty">Impossible de charger les messages.</div>';
        });
    }

    function peindreListe() {
        var zone = el("admin-aide-liste");
        if (!zone) return;
        if (!etat.lignes.length) {
            zone.innerHTML = '<div class="admin-empty">Personne ne nous a écrit pour le moment.</div>';
            return;
        }
        zone.innerHTML = ''
            + '<table class="admin-table"><thead><tr>'
            + '<th>Personne</th><th>Identifiant</th><th>Contact</th><th>Dernier message</th>'
            + '<th>Origine</th><th>Quand</th>'
            + '</tr></thead><tbody>'
            + etat.lignes.map(function (l) {
                var origine = l.source === "litige"
                    ? '<span class="admin-badge danger">Litige</span>'
                    : '<span class="admin-badge">Support</span>';
                return '<tr class="admin-aide-ligne" data-thread="' + l.thread_id + '" tabindex="0">'
                    + '<td><strong>' + echappe(l.nom || "(sans nom)") + '</strong>' + pastille(Number(l.non_lus) || 0) + '</td>'
                    + '<td><code style="font-size:11px">' + echappe(l.user_id) + '</code></td>'
                    + '<td>' + echappe(l.email || "—") + '<br><span style="opacity:.7">'
                    + echappe(l.telephone || "—") + '</span></td>'
                    + '<td>' + echappe(String(l.dernier_texte || "").slice(0, 90))
                    + (String(l.dernier_texte || "").length > 90 ? "…" : "") + '</td>'
                    + '<td>' + origine + '</td>'
                    + '<td>' + quand(l.dernier_le) + '</td>'
                    + '</tr>';
            }).join("")
            + '</tbody></table>';

        Array.prototype.forEach.call(zone.querySelectorAll(".admin-aide-ligne"), function (tr) {
            tr.addEventListener("click", function () { ouvrirFil(Number(tr.dataset.thread)); });
            tr.addEventListener("keydown", function (ev) {
                if (ev.key === "Enter") ouvrirFil(Number(tr.dataset.thread));
            });
        });
    }

    function majBadge() {
        var total = etat.lignes.reduce(function (s, l) { return s + (Number(l.non_lus) || 0); }, 0);
        var b = el("admin-aide-badge");
        if (!b) return;
        b.textContent = String(total);
        b.classList.toggle("hidden", total === 0);
    }

    /* ---------- une conversation ---------- */
    function ouvrirFil(threadId) {
        var ligne = etat.lignes.filter(function (l) { return Number(l.thread_id) === threadId; })[0];
        if (!ligne) return;
        etat.fil = ligne;
        var carte = el("admin-aide-conversation-card");
        var titre = el("admin-aide-titre");
        if (titre) {
            titre.textContent = (ligne.nom || "Personne") + " — " + (ligne.source === "litige" ? "litige" : "support");
        }
        if (carte) {
            carte.classList.remove("hidden");
            carte.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        chargerMessages(threadId);
    }

    function chargerMessages(threadId) {
        var zone = el("admin-aide-messages");
        if (zone) zone.innerHTML = '<p class="admin-empty">Chargement…</p>';
        bd().from("support_messages")
            .select("id, auteur, texte, created_at")
            .eq("thread_id", threadId)
            .order("created_at", { ascending: true })
            .then(function (r) {
                if (r.error) throw r.error;
                peindreMessages(r.data || []);
                // marquer comme lu (compteur de la liste)
                return bd().from("support_messages")
                    .update({ lu_equipe: true })
                    .eq("thread_id", threadId)
                    .eq("auteur", "client")
                    .then(function () { return chargerListe(); });
            })
            .catch(function (e) {
                console.error("[aide] messages impossibles :", e);
                if (zone) zone.innerHTML = '<p class="admin-empty">Impossible de charger cette conversation.</p>';
            });
    }

    function peindreMessages(messages) {
        var zone = el("admin-aide-messages");
        if (!zone) return;
        if (!messages.length) {
            zone.innerHTML = '<p class="admin-empty">Aucun message.</p>';
            return;
        }
        zone.innerHTML = messages.map(function (m) {
            var equipe = m.auteur === "equipe";
            var texte = echappe(m.texte).replace(/\n/g, "<br>");
            return '<div class="admin-aide-msg ' + (equipe ? "est-equipe" : "est-client") + '">'
                + '<div class="admin-aide-msg-tete">' + (equipe ? "Équipe" : "Client") + ' · '
                + quand(m.created_at) + '</div>'
                + '<div class="admin-aide-msg-texte">' + texte + '</div>'
                + '</div>';
        }).join("");
        zone.scrollTop = zone.scrollHeight;
    }

    /* ---------- repondre ---------- */
    function repondre(ev) {
        if (ev) ev.preventDefault();
        var champ = el("admin-aide-input");
        var texte = champ ? String(champ.value || "").trim() : "";
        if (!texte || !etat.fil) return;
        if (champ) champ.value = "";
        bd().from("support_messages").insert({
            thread_id: etat.fil.thread_id,
            auteur: "equipe",
            auteur_id: null,
            texte: texte,
            lu_equipe: true
        }).then(function (r) {
            if (r.error) throw r.error;
            return bd().from("support_threads")
                .update({ updated_at: new Date().toISOString() })
                .eq("id", etat.fil.thread_id);
        }).then(function () {
            chargerMessages(etat.fil.thread_id);
        }).catch(function (e) {
            console.error("[aide] envoi impossible :", e);
            if (champ) champ.value = texte;
            alert("La réponse n'est pas partie. Réessayez.");
        });
    }

    /* ---------- branchement ---------- */
    function demarrer() {
        if (!bd()) return;
        var refresh = el("admin-aide-refresh");
        if (refresh) refresh.addEventListener("click", chargerListe);
        var form = el("admin-aide-form");
        if (form) form.addEventListener("submit", repondre);
        var fermer = el("admin-aide-fermer");
        if (fermer) fermer.addEventListener("click", function () {
            var carte = el("admin-aide-conversation-card");
            if (carte) carte.classList.add("hidden");
            etat.fil = null;
        });

        // La liste se charge quand on ouvre la section (le bouton du menu est déjà
        // branché par admin.js : on écoute le même clic).
        document.querySelectorAll('.side-link[data-section="aide"]').forEach(function (b) {
            b.addEventListener("click", function () { setTimeout(chargerListe, 30); });
        });

        // Au cas où la section est déjà ouverte au chargement.
        var section = el("section-aide");
        if (section && section.classList.contains("active")) chargerListe();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", demarrer);
    } else {
        demarrer();
    }
})();
