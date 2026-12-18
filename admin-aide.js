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

    /* Une ligne par PERSONNE, pas par fil : quelqu'un peut avoir un fil « litige »
       ET un fil « support ». C'est la meme discussion pour lui (son chat les reunit),
       donc l'admin doit voir la meme chose — sinon on lit un fil et on croit que la
       personne n'a jamais repondu. */
    function grouperParPersonne() {
        var par = {};
        etat.lignes.forEach(function (l) {
            var cle = l.user_id || ("t" + l.thread_id);
            if (!par[cle]) {
                par[cle] = { user_id: l.user_id, nom: l.nom || "", email: l.email || "",
                             telephone: l.telephone || "", threads: [], sources: {},
                             non_lus: 0, dernier_texte: "", dernier_le: "" };
            }
            var g = par[cle];
            g.threads.push(Number(l.thread_id));
            g.sources[l.source || "support"] = true;
            g.non_lus += Number(l.non_lus) || 0;
            if (!g.nom && l.nom) g.nom = l.nom;
            if (!g.email && l.email) g.email = l.email;
            if (!g.telephone && l.telephone) g.telephone = l.telephone;
            if (!g.dernier_le || new Date(l.dernier_le) > new Date(g.dernier_le)) {
                g.dernier_le = l.dernier_le;
                g.dernier_texte = l.dernier_texte || "";
            }
        });
        return Object.keys(par).map(function (k) { return par[k]; })
            .sort(function (a, b) { return new Date(b.dernier_le || 0) - new Date(a.dernier_le || 0); });
    }

    function peindreListe() {
        var zone = el("admin-aide-liste");
        if (!zone) return;
        if (!etat.lignes.length) {
            zone.innerHTML = '<div class="admin-empty">Personne ne nous a écrit pour le moment.</div>';
            return;
        }
        var gens = grouperParPersonne();
        zone.innerHTML = ''
            + '<table class="admin-table"><thead><tr>'
            + '<th>Personne</th><th>Identifiant</th><th>Contact</th><th>Dernier message</th>'
            + '<th>Origine</th><th>Quand</th>'
            + '</tr></thead><tbody>'
            + gens.map(function (g) {
                var origine = g.sources.litige
                    ? '<span class="admin-badge danger">Litige</span>'
                    : '<span class="admin-badge">Support</span>';
                return '<tr class="admin-aide-ligne" data-thread="' + (g.threads[0] || "") + '" '
                    + 'data-user="' + echappe(g.user_id || "") + '" tabindex="0">'
                    + '<td><strong>' + echappe(g.nom || "(sans nom)") + '</strong>' + pastille(g.non_lus) + '</td>'
                    + '<td><code style="font-size:11px">' + echappe(g.user_id) + '</code></td>'
                    + '<td>' + echappe(g.email || "—") + '<br><span style="opacity:.7">'
                    + echappe(g.telephone || "—") + '</span></td>'
                    + '<td>' + echappe(String(g.dernier_texte || "").slice(0, 90))
                    + (String(g.dernier_texte || "").length > 90 ? "…" : "") + '</td>'
                    + '<td>' + origine + '</td>'
                    + '<td>' + quand(g.dernier_le) + '</td>'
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
    /* Tous les fils d'une meme personne : c'est SA conversation. Le client, lui, les
       voit reunis dans son chat (support + litige melanges). Si l'admin n'en ouvre
       qu'un, il lit la plainte sans voir les reponses — ou l'inverse. */
    function filsDe(userId, threadIdOuvert) {
        var ids = etat.lignes.filter(function (l) { return String(l.user_id) === String(userId); })
            .map(function (l) { return Number(l.thread_id); });
        if (!ids.length && threadIdOuvert) ids = [Number(threadIdOuvert)];
        return ids;
    }

    function filSupport(userId, threadIdOuvert) {
        var l = etat.lignes.filter(function (x) {
            return String(x.user_id) === String(userId) && x.source === "support";
        })[0];
        return l ? Number(l.thread_id) : Number(threadIdOuvert);
    }

    function ouvrirFil(threadId) {
        var ligne = etat.lignes.filter(function (l) { return Number(l.thread_id) === Number(threadId); })[0];
        if (!ligne) return;
        var ids = filsDe(ligne.user_id, ligne.thread_id);
        etat.fil = {
            thread_id: filSupport(ligne.user_id, ligne.thread_id),   // ou l'on repond
            threads: ids,                                             // ce qu'on affiche
            user_id: ligne.user_id, nom: ligne.nom, source: ligne.source
        };
        var carte = el("admin-aide-conversation-card");
        var titre = el("admin-aide-titre");
        if (titre) {
            titre.textContent = (ligne.nom || "Personne") + " — "
                + (ids.length > 1 ? "toute la conversation" : (ligne.source === "litige" ? "litige" : "support"));
        }
        if (carte) {
            carte.classList.remove("hidden");
            carte.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        chargerMessages(ids);
    }

    function chargerMessages(threads) {
        var ids = Array.isArray(threads) ? threads : [threads];
        var zone = el("admin-aide-messages");
        if (zone) zone.innerHTML = '<p class="admin-empty">Chargement…</p>';
        bd().from("support_messages")
            .select("id, thread_id, auteur, texte, created_at")
            .in("thread_id", ids)
            .order("created_at", { ascending: true })
            .then(function (r) {
                if (r.error) throw r.error;
                peindreMessages(r.data || []);
                // marquer comme lu (compteur de la liste), sur TOUS les fils de la personne
                return bd().from("support_messages")
                    .update({ lu_equipe: true })
                    .in("thread_id", ids)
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
            chargerMessages(etat.fil.threads || etat.fil.thread_id);
        }).catch(function (e) {
            console.error("[aide] envoi impossible :", e);
            if (champ) champ.value = texte;
            alert("La réponse n'est pas partie. Réessayez.");
        });
    }


    /* ---------- « Contacter » depuis la liste des utilisateurs ----------
       Le bouton vit dans le tableau des utilisateurs (admin.js) et porte
       data-user-contact="<id>". Ici on ouvre la MEME conversation que la section
       « Aide utilisateurs » : on retrouve le fil de la personne, on le cree s'il
       n'existe pas, et tout ce qu'on ecrit arrive chez elle dans son chat Support. */
    function ouvrirPour(userId, nom) {
        if (!userId) return;
        // On affiche la section NOUS-MEMES au lieu de compter sur le gestionnaire de
        // menu d'admin.js : s'il n'a pas l'etat attendu, le clic ne faisait rien et la
        // conversation restait dans une section cachee (lecon des bugs du support :
        // ne pas dependre de l'etat d'un autre module).
        var section = el("section-aide");
        if (section) {
            document.querySelectorAll(".content-section").forEach(function (x) { x.classList.remove("active"); });
            section.classList.add("active");
            document.querySelectorAll(".side-link").forEach(function (x) { x.classList.remove("active"); });
            var lien = document.querySelector('.side-link[data-section="aide"]');
            if (lien) lien.classList.add("active");
        }

        var carte = el("admin-aide-conversation-card");
        var titre = el("admin-aide-titre");
        if (titre) titre.textContent = (nom || "Utilisateur") + " — message de l'equipe";
        if (carte) {
            carte.classList.remove("hidden");
            setTimeout(function () { carte.scrollIntoView({ behavior: "smooth", block: "start" }); }, 120);
        }
        var zone = el("admin-aide-messages");
        if (zone) zone.innerHTML = '<p class="admin-empty">Ouverture…</p>';

        // 19/12/2026 — BUGFIX « Contacter » : on lit TOUS les fils de la personne
        // directement en base, sans dependre de etat.lignes (vide si la section Aide
        // n'a jamais ete ouverte, ou perime). Avant, on ne cherchait que le fil
        // source='support' : tout l'historique litige/support etait perdu et on
        // ouvrait un fil vide. Un seul fil support par personne (index unique) :
        // on le reutilise ; on ne le cree que s'il n'existe pas encore.
        bd().from("support_threads")
            .select("id, user_id, source, statut, updated_at")
            .eq("user_id", userId)
            .order("created_at", { ascending: true })
            .then(function (r) {
                if (r.error) throw r.error;
                var fils = r.data || [];
                var support = fils.filter(function (f) { return f.source === "support"; })[0];
                if (support) return { fils: fils, replyId: Number(support.id) };
                return bd().from("support_threads")
                    .insert({ user_id: userId, source: "support", sujet: "Message de l'equipe" })
                    .select("id, user_id, source, statut, updated_at")
                    .maybeSingle()
                    .then(function (r2) {
                        if (r2.error) throw r2.error;
                        if (!r2.data) throw new Error("fil non cree");
                        return { fils: fils.concat([r2.data]), replyId: Number(r2.data.id) };
                    });
            })
            .then(function (res) {
                var fils = res.fils || [];
                var ids = fils.map(function (f) { return Number(f.id); });
                var aLitige = fils.some(function (f) { return f.source === "litige"; });
                etat.fil = { thread_id: res.replyId, threads: ids, user_id: userId,
                             nom: nom || "", source: aLitige ? "litige" : "support" };
                if (titre) {
                    titre.textContent = (nom || "Utilisateur") + " — "
                        + (ids.length > 1 ? "toute la conversation" : (etat.fil.source === "litige" ? "litige" : "support"));
                }
                chargerMessages(ids);
                chargerListe();
            })
            .catch(function (e) {
                console.error("[aide] ouverture impossible :", e);
                if (zone) zone.innerHTML = '<p class="admin-empty">Impossible d\'ouvrir la conversation avec cette personne.</p>';
            });
    }

    window.CCAide = { ouvrirPour: ouvrirPour };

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
        document.addEventListener("click", function (ev) {
            var b = ev.target && ev.target.closest ? ev.target.closest("[data-user-contact]") : null;
            if (!b) return;
            ev.preventDefault();
            ouvrirPour(b.getAttribute("data-user-contact"), b.getAttribute("data-user-name"));
        });

        var section = el("section-aide");
        if (section && section.classList.contains("active")) chargerListe();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", demarrer);
    } else {
        demarrer();
    }
})();
