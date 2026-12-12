/**
 * offre-speciale.js — la page du lien nominatif.
 *
 * Un seul travail : le client ouvre le lien, voit l'offre, se connecte si besoin,
 * paie les frais de mise en relation. Il ne passe jamais par le chat.
 *
 * La reservation qui manquait est creee par la route serveur
 * `special-offer-checkout` (elle verifie le jeton et les droits) ; le paiement
 * lui-meme est celui du site (`/api/payments/initiate`), appele par le module
 * partage paiement-commission.js.
 */
(function () {
    "use strict";

    var FUNCTIONS_URL = "https://cftijcrpawnjmmpkigei.supabase.co/functions/v1";
    var TAILLE_PAGE = 1;

    var el = function (id) { return document.getElementById(id); };
    var jeton = new URLSearchParams(window.location.search).get("t") || "";

    var offre = null;
    var reservationId = null;
    var paiementEnCours = false;

    function montre(id) {
        ["os-loading", "os-offer", "os-error"].forEach(function (x) {
            if (el(x)) el(x).classList.toggle("os-hidden", x !== id);
        });
    }

    function echec(titre, texte) {
        if (el("os-error-title")) el("os-error-title").textContent = titre;
        if (el("os-error-text")) el("os-error-text").textContent = texte;
        montre("os-error");
    }

    function montant(valeur, devise) {
        var n = Number(valeur) || 0;
        try {
            return new Intl.NumberFormat("fr-FR", {
                style: "currency",
                currency: String(devise || "XOF").toUpperCase(),
                maximumFractionDigits: 0
            }).format(n);
        } catch (e) {
            return n + " " + (devise || "");
        }
    }

    /** Lecture par jeton : la table special_offers reste fermee. */
    function chargerOffre(jetonLien) {
        return window.ccSupabase
            .rpc("offre_speciale_par_jeton", { jeton: jetonLien })
            .then(function (rep) {
                if (rep.error) throw rep.error;
                var ligne = Array.isArray(rep.data) ? rep.data[0] : rep.data;
                if (!ligne) return null;
                return ligne;
            });
    }

    function peindre(o) {
        offre = o;
        el("os-origin").textContent = o.origin || "—";
        el("os-destination").textContent = o.destination || "—";
        el("os-kg").textContent = (o.wanted_kg || 0) + " kg";
        el("os-total").textContent = montant(o.total_price, o.currency);
        if (o.travelername) {
            el("os-voyageur").textContent = "Préparée pour vous par " + o.travelername + ".";
        }

        var etat = el("os-state");
        var bouton = el("os-pay");
        var note = el("os-note");

        if (String(o.status) === "paid") {
            etat.className = "os-state is-paid";
            etat.textContent = "✓ Cette offre est déjà réglée. Le voyageur a été prévenu.";
            bouton.classList.add("os-hidden");
            note.classList.add("os-hidden");
            return;
        }
        if (o.est_expiree) {
            etat.className = "os-state is-dead";
            etat.textContent = "Ce lien a expiré. Demandez au voyageur de le relancer depuis son tableau de bord.";
            bouton.classList.add("os-hidden");
            note.classList.add("os-hidden");
            return;
        }
        etat.className = "os-state is-wait";
        etat.textContent = "Paiement en attente. Vos frais de mise en relation ouvrent la conversation avec le voyageur.";
        bouton.classList.remove("os-hidden");
        note.classList.remove("os-hidden");
        montre("os-offer");
    }

    /** Le client a-t-il une session ? (le site la restaure au chargement) */
    function sessionCourante() {
        if (!window.ccSupabase || !window.ccSupabase.auth) return Promise.resolve(null);
        return window.ccSupabase.auth.getSession().then(function (r) {
            return (r && r.data && r.data.session) || null;
        }).catch(function () { return null; });
    }

    /** La route serveur : cree (ou retrouve) la reservation qui permet de payer. */
    function preparerReservation() {
        return sessionCourante().then(function (session) {
            if (!session || !session.access_token) {
                // Pas de session : la porte d'authentification du site, celle du
                // parcours normal. Au retour, la page reprend d'elle-meme.
                if (window.CCCommon && typeof window.CCCommon.openAuthGate === "function") {
                    window.CCCommon.openAuthGate(window.location.href);
                } else {
                    window.location.href = "index.html?next=" + encodeURIComponent(window.location.href);
                }
                return null;
            }
            return fetch(FUNCTIONS_URL + "/special-offer-checkout", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: "Bearer " + session.access_token
                },
                body: JSON.stringify({ token: jeton })
            }).then(function (r) {
                return r.json().then(function (d) { return { statut: r.status, corps: d }; });
            });
        });
    }

    function payer() {
        if (paiementEnCours) return;
        paiementEnCours = true;
        var bouton = el("os-pay");
        var texte = bouton ? bouton.textContent : "";
        if (bouton) { bouton.disabled = true; bouton.textContent = "Préparation du paiement…"; }

        var relance = function () {
            paiementEnCours = false;
            if (bouton) { bouton.disabled = false; bouton.textContent = texte; }
        };

        preparerReservation().then(function (rep) {
            if (!rep) return relance();          // redirection vers l'authentification
            var corps = rep.corps || {};
            if (rep.statut === 401 || corps.code === "AUTH") {
                relance();
                if (window.CCCommon && window.CCCommon.openAuthGate) {
                    window.CCCommon.openAuthGate(window.location.href);
                }
                return;
            }
            if (!corps.success || !corps.reservationId) {
                relance();
                alert(corps.error || "Le paiement n'a pas pu être préparé. Réessayez dans un instant.");
                return;
            }
            reservationId = corps.reservationId;
            var montantCommission = Number(corps.offre && corps.offre.total_price) || 0;
            relance();
            ouvrirPaiementCommission({ reservationId: reservationId, totalAmount: montantCommission });
        }).catch(function () {
            relance();
            alert("Connexion au paiement impossible. Vérifiez votre réseau et réessayez.");
        });
    }

    function demarrer() {
        if (!jeton) {
            echec("Lien incomplet.", "Ce lien n'a pas de jeton : demandez au voyageur de vous le renvoyer.");
            return;
        }
        montre("os-loading");
        if (!window.ccSupabase) {
            echec("Service indisponible.", "Le site n'a pas pu se connecter. Rechargez la page dans un instant.");
            return;
        }
        chargerOffre(jeton).then(function (o) {
            if (!o) {
                echec("Ce lien n'existe pas.", "Vérifiez le lien reçu, ou demandez-en un nouveau au voyageur.");
                return;
            }
            peindre(o);
        }).catch(function () {
            echec("Chargement impossible.", "Vérifiez votre connexion, puis rechargez la page.");
        });

        var bouton = el("os-pay");
        if (bouton) bouton.addEventListener("click", payer);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", demarrer);
    } else {
        demarrer();
    }
})();
