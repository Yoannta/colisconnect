/**
 * support-chat.js — écrire à l'équipe depuis la page Messages.
 *
 * Une seule conversation de support par client (index unique en base). On réutilise
 * l'allure de la fenêtre de chat normale (#support-panel), mais la conversation est
 * celle avec l'équipe : pas de réservation, pas de paiement, pas d'anti-contact.
 *
 * Les données sont protégées par RLS : le client ne voit QUE sa conversation.
 * L'équipe, elle, la lit depuis l'admin (même table, policy admin).
 *
 * Aucune écriture directe dans `support_messages` n'est faite ici sans passer par la
 * table : c'est le seul endroit où le client écrit, et la policy vérifie que le fil
 * lui appartient.
 */
(function () {
    "use strict";

    var el = function (id) { return document.getElementById(id); };
    var etat = { user: null, thread: null, threads: [], ouvert: false, timer: null, mobileAvant: null };

    function echappe(t) {
        return String(t == null ? "" : t)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    function heureCourte(iso) {
        var d = new Date(iso);
        if (isNaN(d.getTime())) return "";
        return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
    }

    function heure(iso) {
        var d = new Date(iso);
        if (isNaN(d.getTime())) return "";
        return d.toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    }

    function bd() { return window.ccSupabase; }

    /* ---------- la ligne « Support » dans la colonne de gauche ----------
       Meme markup que `renderConversations()` de chat.js : .chat-conv-item,
       .conv-avatar (la bulle aux initiales), .conv-info, .conv-top-row / .conv-name /
       .conv-time, .conv-bottom-row / .conv-preview. Toute autre classe serait sans
       style — donc invisible en theme sombre. */
    function peindreLigne(apercu, nonLus, quand) {
        var liste = el("support-list");
        if (!liste) return;
        liste.innerHTML = ''
            + '<button class="chat-conv-item" id="support-open" type="button">'
            + '  <div class="conv-avatar">CC</div>'
            + '  <div class="conv-info">'
            + '    <div class="conv-top-row">'
            + '      <span class="conv-name">Équipe ColisConnect</span>'
            + (quand ? '<span class="conv-time">' + echappe(quand) + '</span>' : '')
            + '    </div>'
            + '    <div class="conv-bottom-row">'
            + '      <span class="conv-preview">' + (apercu ? echappe(apercu) : "Écrivez-nous, nous répondons ici") + '</span>'
            + (nonLus ? '<span class="conv-non-lus" title="Messages non lus">' + echappe(String(nonLus)) + '</span>' : '')
            + '    </div>'
            + '  </div>'
            + '</button>';
        var b = el("support-open");
        if (b) b.addEventListener("click", ouvrir);
    }

    /* ---------- chargement ----------
       TOUS les fils du client, pas seulement « support » : quand il signale un litige,
       le declencheur ouvre un fil « litige » avec le signalement deja redige. Ce fil
       doit apparaitre dans SON chat (sinon : « sur la page admin la conversation est
       la, mais chez moi je ne vois rien »). */
    function chargerThreads() {
        var sb = bd();
        if (!sb || !etat.user) return Promise.resolve([]);
        return sb.from("support_threads")
            .select("id, source, statut, updated_at")
            .eq("user_id", etat.user.id)
            .order("updated_at", { ascending: false })
            .then(function (r) {
                if (r.error) throw r.error;
                etat.threads = r.data || [];
                etat.thread = etat.threads.filter(function (t) { return t.source === "support"; })[0] || null;
                return etat.threads;
            });
    }

    /* ---------- non lus ----------
       On lit la derniere ouverture (`lectures_messages`, canal 'support') et on compte les
       messages d'equipe arrives depuis. En base, pas dans le navigateur : ouvrir sur le
       telephone ne fait pas re-apparaitre la pastille sur le PC. */
    function marquerSupportLu() {
        var sb = bd();
        if (!sb || !etat.user) return Promise.resolve();
        return sb.from("lectures_messages")
            .upsert({ user_id: etat.user.id, canal: "support", conversation_id: "support",
                      vu_le: new Date().toISOString() },
                    { onConflict: "user_id,canal,conversation_id" })
            .then(function () {}, function () {});
    }

    function compterNonLusSupport(ids) {
        var sb = bd();
        if (!sb || !etat.user || !ids || !ids.length) return Promise.resolve(0);
        return sb.from("lectures_messages")
            .select("vu_le")
            .eq("user_id", etat.user.id)
            .eq("canal", "support")
            .maybeSingle()
            .then(function (r) {
                var vu = r && r.data && r.data.vu_le;
                var q = sb.from("support_messages").select("id", { count: "exact", head: true })
                    .in("thread_id", ids).eq("auteur", "equipe");
                if (vu) q = q.gt("created_at", vu);
                return q.then(function (c) { return (c && c.count) || 0; }, function () { return 0; });
            }, function () { return 0; });
    }

    function chargerApercu() {
        var sb = bd();
        if (!sb || !etat.user) return Promise.resolve();
        // L'apercu doit refleter le DERNIER message, tous fils confondus (un litige
        // ouvert par le declencheur ne met pas `updated_at` a jour : on ne peut pas
        // s'y fier).
        return sb.from("support_threads")
            .select("id")
            .eq("user_id", etat.user.id)
            .then(function (r) {
                var ids = (r.data || []).map(function (t) { return t.id; });
                if (!ids.length) { peindreLigne("", 0, ""); return; }
                return sb.from("support_messages")
                    .select("texte, auteur, created_at")
                    .in("thread_id", ids)
                    .order("created_at", { ascending: false })
                    .limit(1)
                    .then(function (m) {
                        var dernier = (m.data || [])[0];
                        return compterNonLusSupport(ids).then(function (n) {
                            peindreLigne(
                                dernier ? (dernier.auteur === "equipe" ? "Équipe : " : "Vous : ") + dernier.texte : "",
                                etat.ouvert ? 0 : n,
                                dernier ? heureCourte(dernier.created_at) : "");
                        });
                    });
            })
            .catch(function () { peindreLigne("", 0, ""); });
    }

    /* ---------- affichage des messages ----------
       Memes classes que `renderSingleMessage()` de chat.js : .chat-msg-row +
       .chat-msg-left / .chat-msg-right, puis .chat-bubble-traveler / .chat-bubble-user
       et .chat-msg-time. C'est ce qui donne la bulle arrondie et les couleurs du
       theme (clair comme sombre). */
    function peindreMessages(messages) {
        var zone = el("support-messages");
        if (!zone) return;
        if (!messages.length) {
            zone.innerHTML = '<div class="chat-no-messages"><span>💬</span>Écrivez-nous : un problème de colis, '
                + 'une question sur un paiement, un litige.<br><small>Nous lisons et nous répondons ici.</small></div>';
            return;
        }
        zone.innerHTML = messages.map(function (m) {
            var moi = m.auteur === "client";
            // Un message peut porter une ACTION (ex. « retirer ma plainte ») : on affiche
            // un bouton sous le texte, dans la même bulle.
            var bouton = "";
            if (m.action === "retirer_plainte" && m.action_ref) {
                bouton = '<button type="button" class="chat-bubble-action" data-retirer-plainte="'
                    + echappe(m.action_ref) + '">Retirer ma plainte</button>';
            }
            // « Porter plainte en retour » : meme bouton, ouvre le formulaire de
            // signalement (raison + contact facultatif) contre celui qui a signale.
            if (m.action === "porter_plainte" && m.action_cible) {
                bouton = '<button type="button" class="chat-bubble-action" data-porter-plainte="'
                    + echappe(m.action_cible) + '" data-litige="' + echappe(m.action_ref || "") + '">'
                    + 'Porter plainte en retour</button>';
            }
            // 19/12/2026 — message lie a UNE publication de personne a risque :
            // action_ref = id de LA publication (plusieurs publications possibles).
            if (m.action === "risque" && m.action_ref) {
                bouton = '<div class="chat-bubble-actions">'
                    + '<button type="button" class="chat-bubble-action" data-modifier-risque="'
                    + echappe(m.action_ref) + '">Modifier ma publication de risque</button>'
                    + '<button type="button" class="chat-bubble-action" data-retirer-risque="'
                    + echappe(m.action_ref) + '">Retirer ma publication de risque</button>'
                    + '</div>';
            }
            if (m.action === "risque_republier" && m.action_ref) {
                bouton = '<button type="button" class="chat-bubble-action" data-republier-risque="'
                    + echappe(m.action_ref) + '">Republier ma publication de risque</button>';
            }
            return '<div class="chat-msg-row ' + (moi ? "chat-msg-right" : "chat-msg-left") + '">'
                + '<div class="' + (moi ? "chat-bubble-user" : "chat-bubble-traveler") + '">'
                + echappe(m.texte).replace(/\n/g, "<br>")
                + (m.created_at ? '<span class="chat-msg-time">' + heureCourte(m.created_at) + '</span>' : '')
                + bouton
                + '</div></div>';
        }).join("");
        zone.scrollTop = zone.scrollHeight;
    }

    function chargerMessages() {
        var sb = bd();
        var ids = (etat.threads || []).map(function (t) { return t.id; });
        if (!sb || !ids.length) { peindreMessages([]); return Promise.resolve(); }
        return sb.from("support_messages")
            .select("id, auteur, texte, created_at, action, action_ref, action_cible")
            .in("thread_id", ids)
            .order("created_at", { ascending: true })
            .then(function (r) {
                if (r.error) throw r.error;
                peindreMessages(r.data || []);
            })
            .catch(function () {
                var zone = el("support-messages");
                if (zone) zone.innerHTML = '<div class="chat-no-messages"><span>⚠️</span>Impossible de charger la conversation.'
                    + '<br><small>Rechargez la page.</small></div>';
            });
    }

    /* ---------- ouvrir / fermer ---------- */
    function ouvrir() {
        var panneau = el("support-panel");
        var chat = el("chat-panel");
        if (!panneau) return;
        // Ne PAS toucher a `body.thread-open` : c'est l'etat de chat.js, qu'il remet a
        // jour de son cote — il retirait donc la classe juste apres, et nos messages
        // redevenaient invisibles (« dehors on voit les messages, dedans rien »).
        // La visibilite de la zone et du champ est assuree par le CSS du panneau
        // (#support-panel), pas par une classe du body.
        // Mobile (<= 800 px) : chat.js amene un panneau a l'ecran en posant
        // .mobile-hidden sur la barre laterale et .mobile-active sur le panneau
        // (sinon .chat-panel reste en translateX(100%) hors champ, et la barre
        // laterale plein ecran masque tout -> « on clique sur Support, ca n'ouvre
        // pas »). On memorise l'etat d'avant pour le rendre a la fermeture.
        var sidebar = document.querySelector(".chat-sidebar");
        etat.mobileAvant = {
            sidebarHidden: !!(sidebar && sidebar.classList.contains("mobile-hidden")),
            convOpen: document.body.classList.contains("chat-conv-open")
        };
        if (chat) chat.classList.add("hidden");
        panneau.classList.remove("hidden");
        if (sidebar) sidebar.classList.add("mobile-hidden");
        panneau.classList.add("mobile-active");
        document.body.classList.add("chat-conv-open");
        etat.ouvert = true;
        chargerThreads().then(chargerMessages).then(marquerSupportLu).then(function () {
            var champ = el("support-input");
            if (champ) champ.focus();
        });
        if (etat.timer) clearInterval(etat.timer);
        etat.timer = setInterval(function () {
            if (etat.ouvert) chargerThreads().then(chargerMessages).then(marquerSupportLu);
            else chargerApercu();
        }, 8000);
    }

    function fermer() {
        var panneau = el("support-panel");
        var chat = el("chat-panel");
        if (panneau) { panneau.classList.add("hidden"); panneau.classList.remove("mobile-active"); }
        if (chat) chat.classList.remove("hidden");
        // Restaure la vue mobile d'avant l'ouverture : liste des conversations
        // (barre laterale visible) ou conversation ouverte (barre masquee).
        var sidebar = document.querySelector(".chat-sidebar");
        var avant = etat.mobileAvant || { sidebarHidden: false, convOpen: false };
        if (sidebar) sidebar.classList.toggle("mobile-hidden", !!avant.sidebarHidden);
        document.body.classList.toggle("chat-conv-open", !!avant.convOpen);
        etat.mobileAvant = null;
        etat.ouvert = false;
        if (etat.timer) { clearInterval(etat.timer); etat.timer = null; }
        chargerApercu();
    }

    /* ---------- popup de litige (retrait de plainte / plainte en retour) ----------
       Meme principe que la popup du profil : un texte a remplir, un contact
       facultatif, une erreur, un bouton. Le mode change le titre et ce qui part. */
    var modale = null;

    function modalEl(x) { return document.getElementById(x); }

    /* ---------- la popup doit exister meme si le HTML servi est ancien ----------
       Le bouton est rendu par ce fichier, mais le formulaire de la popup vit dans
       chat.html. Si un navigateur garde une vieille page en cache, le clic tombait
       dans le vide (« je clique sur Retirer ma plainte, ca ne fonctionne pas »).
       Donc on fabrique la popup ici quand elle manque. */
    function assurerModale() {
        if (document.getElementById("cc-litige-modal")) return;
        var d = document.createElement("div");
        d.innerHTML = ''
            + '<div id="cc-litige-modal" class="modal hidden" role="dialog" aria-modal="true" aria-labelledby="cc-litige-titre">'
            + '  <div class="modal-card cc-litige-card">'
            + '    <button class="close-modal" id="cc-litige-fermer" aria-label="Fermer">x</button>'
            + '    <h2 id="cc-litige-titre">Retirer ma plainte</h2>'
            + '    <p class="cc-litige-intro" id="cc-litige-intro"></p>'
            + '    <label for="cc-litige-message" id="cc-litige-label">Pourquoi retirez-vous votre plainte ?</label>'
            + '    <textarea id="cc-litige-message" rows="4" maxlength="2000"></textarea>'
            + '    <div id="cc-litige-contact-bloc">'
            + '      <label for="cc-litige-contact">Votre contact (facultatif)</label>'
            + '      <input id="cc-litige-contact" type="text" maxlength="200">'
            + '    </div>'
            + '    <p id="cc-litige-erreur" class="cc-litige-erreur"></p>'
            + '    <button type="button" class="btn primary" id="cc-litige-valider">Envoyer</button>'
            + '    <p class="cc-litige-note">Ce message n\'est lu que par l\'équipe ColisConnect.</p>'
            + '  </div>'
            + '</div>';
        document.body.appendChild(d.firstChild);
        var f = document.getElementById("cc-litige-fermer");
        if (f) f.addEventListener("click", fermerModale);
        var v = document.getElementById("cc-litige-valider");
        if (v) v.addEventListener("click", envoyerModale);
        var m = document.getElementById("cc-litige-modal");
        if (m) {
            m.addEventListener("click", function (ev) { if (ev.target === m) fermerModale(); });
            m.addEventListener("keydown", function (ev) { if (ev.key === "Escape") fermerModale(); });
        }
    }



    function modalErreur(t) { var z = modalEl("cc-litige-erreur"); if (z) z.textContent = t || ""; }

    function fermerModale() {
        var m = modalEl("cc-litige-modal");
        if (m) m.classList.add("hidden");
        modale = null;
    }

    function ouvrirModale(mode, ref, cible, nom) {
        assurerModale();   // HTML en cache ? la popup est creee a la volee
        modale = { mode: mode, ref: ref || "", cible: cible || "", nom: nom || "cette personne" };
        modalErreur("");
        var titre = modalEl("cc-litige-titre");
        var intro = modalEl("cc-litige-intro");
        var label = modalEl("cc-litige-label");
        var contact = modalEl("cc-litige-contact-bloc");
        var bouton = modalEl("cc-litige-valider");
        var message = modalEl("cc-litige-message");

        if (mode === "retrait") {
            if (titre) titre.textContent = "Retirer ma plainte";
            if (intro) intro.textContent = "Vous allez retirer votre plainte. Dites-nous en quelques mots pourquoi : cela reste dans le dossier.";
            if (label) label.textContent = "Pourquoi retirez-vous votre plainte ?";
            if (contact) contact.classList.add("hidden");
            if (bouton) bouton.textContent = "Retirer ma plainte";
        } else {
            if (titre) titre.textContent = "Porter plainte en retour";
            if (intro) intro.innerHTML = "Vous signalez <strong>" + echappe(modale.nom)
                + "</strong>. Décrivez les faits : nous vous répondons, et nous contactons la personne avant de décider quoi que ce soit.";
            if (label) label.textContent = "Ce qui s'est passé";
            if (contact) contact.classList.remove("hidden");
            if (bouton) bouton.textContent = "Envoyer le signalement";
        }
        if (message) message.value = "";
        var champContact = modalEl("cc-litige-contact");
        if (champContact) champContact.value = "";
        var m = modalEl("cc-litige-modal");
        if (m) m.classList.remove("hidden");
        if (message) message.focus();
    }

    function envoyerModale() {
        if (!modale) return;
        var message = (modalEl("cc-litige-message") || {}).value || "";
        var contact = (modalEl("cc-litige-contact") || {}).value || "";
        var bouton = modalEl("cc-litige-valider");
        if (message.trim().length < 10) {
            modalErreur("Expliquez en quelques mots ce qui s'est passé (au moins 10 caractères).");
            return;
        }
        modalErreur("");
        var texteBouton = bouton ? bouton.textContent : "";
        if (bouton) { bouton.disabled = true; bouton.textContent = "Envoi…"; }
        var mode = modale.mode, ref = modale.ref, cible = modale.cible, nom = modale.nom;

        var sb = bd();
        (sb ? sb.auth.getSession() : Promise.resolve(null)).then(function (r) {
            var s = r && r.data && r.data.session;
            var url = "https://cftijcrpawnjmmpkigei.supabase.co/functions/v1/"
                + (mode === "retrait" ? "retirer-plainte" : "signaler-litige");
            var corps = mode === "retrait"
                ? { litige_id: Number(ref), raison: message.trim() }
                : { cible_id: cible, cible_nom: nom, message: message.trim(), contact: contact.trim() };
            var entetes = { "Content-Type": "application/json" };
            if (s && s.access_token) entetes.Authorization = "Bearer " + s.access_token;
            return fetch(url, { method: "POST", headers: entetes, body: JSON.stringify(corps) })
                .then(function (rep) { return rep.json().then(function (j) { return { ok: rep.ok, corps: j }; }); });
        }).then(function (res) {
            if (bouton) { bouton.disabled = false; bouton.textContent = texteBouton; }
            if (!res || !res.ok || !res.corps || !res.corps.success) {
                modalErreur((res && res.corps && (res.corps.erreur || res.corps.error)) || "L'envoi a échoué. Réessayez.");
                return;
            }
            fermerModale();
            chargerThreads().then(chargerMessages).then(chargerApercu);
        }).catch(function () {
            if (bouton) { bouton.disabled = false; bouton.textContent = texteBouton; }
            modalErreur("Connexion impossible. Votre texte est conservé : réessayez.");
        });
    }

    /* ---------- retirer sa plainte (bouton dans la bulle) ---------- */
    function retirerPlainte(litigeId, bouton) {
        var sb = bd();
        if (!sb || !litigeId) return;
        if (bouton) { bouton.disabled = true; bouton.textContent = "Envoi…"; }
        sb.auth.getSession().then(function (r) {
            var s = r && r.data && r.data.session;
            if (!s) throw new Error("session absente");
            return fetch("https://cftijcrpawnjmmpkigei.supabase.co/functions/v1/retirer-plainte", {
                method: "POST",
                headers: { "Content-Type": "application/json", "Authorization": "Bearer " + s.access_token },
                body: JSON.stringify({ litige_id: Number(litigeId) })
            }).then(function (rep) { return rep.json(); });
        }).then(function (j) {
            if (!j || !j.success) throw new Error((j && j.erreur) || "refus");
            chargerMessages();
        }).catch(function (e) {
            console.error("[support] retrait impossible :", e);
            if (bouton) { bouton.disabled = false; bouton.textContent = "Retirer ma plainte"; }
        });
    }

    /* ---------- envoyer ---------- */
    function envoyer(ev) {
        if (ev) ev.preventDefault();
        var champ = el("support-input");
        var texte = champ ? String(champ.value || "").trim() : "";
        var sb = bd();
        if (!texte || !sb || !etat.user) return;
        if (champ) champ.value = "";

        var pret = etat.thread ? Promise.resolve(etat.thread)
            : sb.from("support_threads")
                .insert({ user_id: etat.user.id, source: "support", sujet: "Support client" })
                .select("id, source, statut, updated_at")
                .single()
                .then(function (r) {
                    if (r.error) throw r.error;
                    etat.thread = r.data;
                    etat.threads = (etat.threads || []).concat([r.data]);
                    return etat.thread;
                });

        pret.then(function (t) {
            return sb.from("support_messages").insert({
                thread_id: t.id,
                auteur: "client",
                auteur_id: etat.user.id,
                texte: texte
            });
        }).then(function (r) {
            if (r && r.error) throw r.error;
            return sb.from("support_threads").update({ updated_at: new Date().toISOString() }).eq("id", etat.thread.id);
        }).then(function () {
            return chargerMessages();
        }).catch(function (e) {
            console.error("[support] envoi impossible :", e);
            var zone = el("support-messages");
            if (zone) {
                zone.insertAdjacentHTML("beforeend",
                    '<div class="support-erreur">Le message n\'est pas parti. Réessayez.</div>');
            }
            if (champ) champ.value = texte;
        });
    }

    /* ---------- retirer / republier UNE publication de risque (celle du message) ----------
       19/12/2026 : le retrait demande la raison dans une popup puis l'Edge Function
       risque-message (action=retirer) met a jour LA publication (meme id), efface les
       boutons des anciens messages et poste le message LIA de retrait avec le bouton
       Republier. Republier (action=republier) remet la MEME publication en attente et
       poste un nouveau message LIA avec Modifier / Retirer. */
    var retraitRisque = { ref: null };

    function brancherModaleRisque() {
        var m = modalEl("cc-risque-retrait-modal");
        if (!m || m.dataset.bound === "1") return;
        m.dataset.bound = "1";
        var f = modalEl("cc-risque-retrait-fermer");
        if (f) f.addEventListener("click", fermerRetraitRisque);
        var v = modalEl("cc-risque-retrait-valider");
        if (v) v.addEventListener("click", envoyerRetraitRisque);
        m.addEventListener("click", function (ev) { if (ev.target === m) fermerRetraitRisque(); });
        m.addEventListener("keydown", function (ev) { if (ev.key === "Escape") fermerRetraitRisque(); });
    }

    function assurerModaleRisque() {
        if (!modalEl("cc-risque-retrait-modal")) {
            var d = document.createElement("div");
            d.innerHTML = ''
                + '<div id="cc-risque-retrait-modal" class="modal hidden" role="dialog" aria-modal="true" aria-labelledby="cc-risque-retrait-titre">'
                + '  <div class="modal-card cc-litige-card">'
                + '    <button type="button" class="close-modal" id="cc-risque-retrait-fermer" aria-label="Fermer">x</button>'
                + '    <h2 id="cc-risque-retrait-titre">Retirer ma publication de risque</h2>'
                + '    <p class="cc-litige-intro">Expliquez-nous pourquoi vous retirez cette publication.</p>'
                + '    <label for="cc-risque-retrait-raison">Raison du retrait</label>'
                + '    <textarea id="cc-risque-retrait-raison" rows="4" maxlength="1000"></textarea>'
                + '    <p id="cc-risque-retrait-erreur" class="cc-litige-erreur"></p>'
                + '    <button type="button" class="btn primary" id="cc-risque-retrait-valider">Retirer ma publication</button>'
                + '  </div>'
                + '</div>';
            document.body.appendChild(d.firstChild);
        }
        brancherModaleRisque();
    }

    function erreurRetraitRisque(t) { var z = modalEl("cc-risque-retrait-erreur"); if (z) z.textContent = t || ""; }

    function fermerRetraitRisque() {
        var m = modalEl("cc-risque-retrait-modal");
        if (m) m.classList.add("hidden");
        retraitRisque.ref = null;
    }

    function ouvrirRetraitRisque(ref) {
        assurerModaleRisque();
        retraitRisque.ref = ref;
        var t = modalEl("cc-risque-retrait-raison");
        if (t) t.value = "";
        erreurRetraitRisque("");
        var v = modalEl("cc-risque-retrait-valider");
        if (v) { v.disabled = false; v.textContent = "Retirer ma publication"; }
        var m = modalEl("cc-risque-retrait-modal");
        if (m) m.classList.remove("hidden");
        if (t) t.focus();
    }

    function appelerRisqueMessage(corps) {
        var sb = bd();
        if (!sb || !sb.functions || typeof sb.functions.invoke !== "function") {
            return Promise.reject(new Error("Fonction serveur indisponible."));
        }
        return sb.functions.invoke("risque-message", { body: corps }).then(function (res) {
            if (res && res.error) throw res.error;
            var data = res && res.data;
            if (!data || !data.success) throw new Error((data && data.erreur) || "Action impossible.");
            return data;
        });
    }

    function envoyerRetraitRisque() {
        if (!retraitRisque.ref) return;
        var champ = modalEl("cc-risque-retrait-raison");
        var raison = champ ? String(champ.value || "").trim() : "";
        if (raison.length < 5) {
            erreurRetraitRisque("Merci d'indiquer la raison du retrait (au moins 5 caractères).");
            if (champ) champ.focus();
            return;
        }
        erreurRetraitRisque("");
        var bouton = modalEl("cc-risque-retrait-valider");
        if (bouton) { bouton.disabled = true; bouton.textContent = "Envoi…"; }
        var ref = retraitRisque.ref;
        appelerRisqueMessage({ action: "retirer", risque_id: Number(ref), raison: raison }).then(function () {
            fermerRetraitRisque();
            chargerMessages();
            chargerApercu();
        }).catch(function (e) {
            console.error("[support] retrait risque impossible :", e);
            erreurRetraitRisque((e && e.message) || "Retrait impossible. Réessayez.");
            if (bouton) { bouton.disabled = false; bouton.textContent = "Retirer ma publication"; }
        });
    }

    function republierRisquePublication(ref, bouton) {
        if (!ref) return;
        if (bouton) { bouton.disabled = true; bouton.textContent = "Republication…"; }
        appelerRisqueMessage({ action: "republier", risque_id: Number(ref) }).then(function () {
            chargerMessages();
            chargerApercu();
        }).catch(function (e) {
            console.error("[support] republication risque impossible :", e);
            if (bouton) { bouton.disabled = false; bouton.textContent = "Republier ma publication de risque"; }
            alert("Republication impossible : " + ((e && e.message) || "réessayez."));
        });
    }

    /* ---------- demarrage ---------- */
    function demarrer() {
        var sb = bd();
        if (!sb) return;
        sb.auth.getSession().then(function (r) {
            var s = r && r.data && r.data.session;
            if (!s || !s.user) return;             // pas connecté : pas de support
            etat.user = s.user;
            chargerApercu();

            // clic sur le bouton « Retirer ma plainte » (delegue : les bulles sont
            // re-dessinees a chaque rafraichissement)
            var zone = el("support-messages");
            if (zone) {
                zone.addEventListener("click", function (ev) {
                    // 19/12/2026 — actions liees a UNE publication de risque (action_ref)
                    var mr = ev.target && ev.target.closest ? ev.target.closest("[data-modifier-risque]") : null;
                    if (mr) {
                        ev.preventDefault();
                        window.location.href = "results.html?modifierRisque=" + encodeURIComponent(mr.getAttribute("data-modifier-risque"));
                        return;
                    }
                    var rr = ev.target && ev.target.closest ? ev.target.closest("[data-retirer-risque]") : null;
                    if (rr) { ev.preventDefault(); ouvrirRetraitRisque(rr.getAttribute("data-retirer-risque")); return; }
                    var rp = ev.target && ev.target.closest ? ev.target.closest("[data-republier-risque]") : null;
                    if (rp) { ev.preventDefault(); republierRisquePublication(rp.getAttribute("data-republier-risque"), rp); return; }
                    var r = ev.target && ev.target.closest ? ev.target.closest("[data-retirer-plainte]") : null;
                    if (r) { ev.preventDefault(); ouvrirModale("retrait", r.getAttribute("data-retirer-plainte")); return; }
                    var c = ev.target && ev.target.closest ? ev.target.closest("[data-porter-plainte]") : null;
                    if (c) {
                        ev.preventDefault();
                        var cible = c.getAttribute("data-porter-plainte");
                        var ref = c.getAttribute("data-litige") || "";
                        // le nom de la personne visee : profil public
                        var sb = bd();
                        var pNom = (sb && cible)
                            ? sb.from("profiles").select("full_name").eq("id", cible).maybeSingle()
                                .then(function (x) { return (x && x.data && x.data.full_name) || "cette personne"; })
                                .catch(function () { return "cette personne"; })
                            : Promise.resolve("cette personne");
                        pNom.then(function (nom) { ouvrirModale("plainte", ref, cible, nom); });
                    }
                });
            }

            // la popup : fermer, valider, Echap, clic sur le fond
            var mFermer = modalEl("cc-litige-fermer");
            if (mFermer) mFermer.addEventListener("click", fermerModale);
            var mValider = modalEl("cc-litige-valider");
            if (mValider) mValider.addEventListener("click", envoyerModale);
            var mPopup = modalEl("cc-litige-modal");
            if (mPopup) {
                mPopup.addEventListener("click", function (ev) { if (ev.target === mPopup) fermerModale(); });
                mPopup.addEventListener("keydown", function (ev) { if (ev.key === "Escape") fermerModale(); });
            }

            assurerModaleRisque();

            var retour = el("support-back-btn");
            if (retour) retour.addEventListener("click", fermer);
            var form = el("support-form");
            if (form) form.addEventListener("submit", envoyer);

            // Ouvrir une vraie conversation referme le support (les deux panneaux se
            // disputent la même place).
            var liste = el("conversations-list");
            if (liste) liste.addEventListener("click", function () { if (etat.ouvert) fermer(); });
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", demarrer);
    } else {
        demarrer();
    }
})();
