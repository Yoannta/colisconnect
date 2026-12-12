/**
 * signaler-litige.js — « en cas de litige avec cette personne, cliquez ici ».
 *
 * Un seul travail : ouvrir la popup, recueillir les faits, envoyer. Le signalement
 * passe par la fonction serveur `signaler-litige` (la table `litiges` est fermee :
 * ni lecture ni ecriture depuis le site), qui previent l'equipe par la chaine
 * d'alerte deja en place.
 *
 * Regles tenues ici :
 *   - on ne signale pas son propre profil (la bande disparait) ;
 *   - le nom de la personne est fige depuis le profil affiche, jamais saisi ;
 *   - un echec reseau laisse le texte tape en place (on ne perd pas ce qu'il a ecrit).
 */
(function () {
    "use strict";

    var FONCTION = "https://cftijcrpawnjmmpkigei.supabase.co/functions/v1/signaler-litige";
    var MINIMUM = 10;

    var el = function (id) { return document.getElementById(id); };
    var idCible = new URLSearchParams(window.location.search).get("id") || "";

    function nomAffiche() {
        var h = document.querySelector(".profil-nom");
        return h ? h.textContent.trim() : "";
    }

    function erreur(texte) {
        var zone = el("litige-erreur");
        if (zone) zone.textContent = texte || "";
    }

    function ouvrir() {
        if (!idCible) return;
        var nom = nomAffiche();
        if (el("litige-nom")) el("litige-nom").textContent = nom || "cette personne";
        erreur("");
        var modal = el("litige-modal");
        if (modal) modal.classList.remove("hidden");
        var champ = el("litige-message");
        if (champ) champ.focus();
    }

    function fermer() {
        var modal = el("litige-modal");
        if (modal) modal.classList.add("hidden");
    }

    function session() {
        if (!window.ccSupabase || !window.ccSupabase.auth) return Promise.resolve(null);
        return window.ccSupabase.auth.getSession()
            .then(function (r) { return (r && r.data && r.data.session) || null; })
            .catch(function () { return null; });
    }

    function envoyer() {
        var message = (el("litige-message") || {}).value || "";
        var contact = (el("litige-contact") || {}).value || "";
        var bouton = el("litige-envoyer");

        if (message.trim().length < MINIMUM) {
            erreur("Expliquez en quelques mots ce qui s'est passé (au moins " + MINIMUM + " caractères).");
            return;
        }
        erreur("");
        var texteBouton = bouton ? bouton.textContent : "";
        if (bouton) { bouton.disabled = true; bouton.textContent = "Envoi…"; }

        session().then(function (s) {
            var entetes = { "Content-Type": "application/json" };
            if (s && s.access_token) entetes.Authorization = "Bearer " + s.access_token;
            return fetch(FONCTION, {
                method: "POST",
                headers: entetes,
                body: JSON.stringify({
                    cible_id: idCible,
                    cible_nom: nomAffiche(),
                    message: message.trim(),
                    contact: contact.trim()
                })
            });
        }).then(function (r) {
            return r.json().then(function (d) { return { statut: r.status, corps: d }; });
        }).then(function (rep) {
            if (bouton) { bouton.disabled = false; bouton.textContent = texteBouton; }
            if (rep.statut !== 200 || !rep.corps || !rep.corps.success) {
                erreur((rep.corps && rep.corps.error) || "L'envoi a échoué. Réessayez dans un instant.");
                return;
            }
            var carte = document.querySelector("#litige-modal .modal-card");
            if (carte) {
                carte.innerHTML = ''
                    + '<button class="close-modal" id="litige-fermer-2" aria-label="Fermer">x</button>'
                    + '<h2>Signalement envoyé</h2>'
                    + '<p class="litige-intro">Merci. Nous avons reçu votre message au sujet de '
                    + '<strong>' + (nomAffiche() || "cette personne") + '</strong>.</p>'
                    + '<p class="litige-note">Nous contactons la personne concernée avant de décider '
                    + 'quoi que ce soit, et nous revenons vers vous.</p>'
                    + '<button type="button" class="btn primary litige-envoyer" id="litige-fin">Fermer</button>';
                var fin = el("litige-fin");
                if (fin) fin.addEventListener("click", fermer);
                var croix = el("litige-fermer-2");
                if (croix) croix.addEventListener("click", fermer);
            }
        }).catch(function () {
            if (bouton) { bouton.disabled = false; bouton.textContent = texteBouton; }
            erreur("Connexion impossible. Votre texte est conservé : réessayez dans un instant.");
        });
    }

    function demarrer() {
        var bande = el("litige-bande");
        if (!bande || !idCible) return;   // page sans profil vise : rien a signaler

        // On ne se signale pas soi-meme.
        session().then(function (s) {
            var moi = s && s.user ? s.user.id : null;
            if (moi && String(moi) === String(idCible)) return;
            bande.classList.remove("hidden");
        });

        var ouvrirBtn = el("litige-ouvrir");
        if (ouvrirBtn) ouvrirBtn.addEventListener("click", ouvrir);
        var fermerBtn = el("litige-fermer");
        if (fermerBtn) fermerBtn.addEventListener("click", fermer);
        var envoyerBtn = el("litige-envoyer");
        if (envoyerBtn) envoyerBtn.addEventListener("click", envoyer);
        var modal = el("litige-modal");
        if (modal) {
            modal.addEventListener("click", function (ev) {
                if (ev.target === modal) fermer();
            });
            modal.addEventListener("keydown", function (ev) {
                if (ev.key === "Escape") fermer();
            });
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", demarrer);
    } else {
        demarrer();
    }
})();
