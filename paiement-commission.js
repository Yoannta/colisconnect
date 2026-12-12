/**
 * paiement-commission.js — la modale de paiement des frais de mise en relation.
 *
 * POURQUOI CE MODULE EXISTE : ce code vivait dans chat.js. La page du lien
 * nominatif (offre-speciale.html) doit payer les memes frais SANS passer par le
 * chat. Le guide anti-doublon est formel : une seule implementation par
 * fonctionnalite. Le code a donc ete DEPLACE ici, et chat.js l'appelle comme la
 * page du lien.
 *
 * Usage :
 *   window.CCPaiementCommission.ouvrir({ reservationId: 12, totalAmount: 30000 });
 *
 * Ce module ne calcule aucun montant metier : la commission est forfaitaire et
 * c'est `initiate-payment` qui fait foi cote serveur. Il affiche, il lance, il
 * surveille.
 */
(function () {
    "use strict";

    // Valeur affichee avant l'appel serveur. Elle doit rester alignee sur
    // COMMISSION_XOF de chat.js et COMMISSION_AMOUNT de initiate-payment.
    var COMMISSION_XOF = 200; // PHASE DE TEST : 200 F. Valeur reelle : 2000.

    var etat = { reservationId: null, etape: null, montant: 0, totalAmount: 0, devise: "XOF" };

    function noeud(id) { return document.getElementById(id); }

    function echapper(texte) {
        var d = document.createElement("div");
        d.textContent = String(texte == null ? "" : texte);
        return d.innerHTML;
    }

    function deviseUtilisateur() {
        try {
            if (window.CCCommon && window.CCCommon.getUserCurrency) {
                return window.CCCommon.getUserCurrency() || "XOF";
            }
        } catch (e) { /* on retombe sur XOF */ }
        return "XOF";
    }

    function formate(montant, devise) {
        try {
            if (window.CCCommon && window.CCCommon.formatAmount) {
                return window.CCCommon.formatAmount(montant, devise);
            }
        } catch (e) { /* format local */ }
        return String(montant) + " " + (devise || "");
    }

    function convertir(montant, de, vers) {
        try {
            if (window.CCCommon && window.CCCommon.convertCurrency) {
                return window.CCCommon.convertCurrency(montant, de, vers);
            }
        } catch (e) { /* pas de conversion : montant de base */ }
        return montant;
    }

    /** Ouvre la modale : choix du moyen de paiement, ou preuve si deja paye. */
    function ouvrir(options) {
        var opts = options || {};
        etat.reservationId = opts.reservationId || null;
        if (!etat.reservationId) {
            alert("Identifiant de réservation manquant.");
            return;
        }
        if (opts.totalAmount != null) etat.totalAmount = Number(opts.totalAmount) || 0;

        var modal = noeud("split-payment-modal");
        var hub = noeud("payment-modal-container");
        var manuel = noeud("manual-payment-panel");
        if (!modal || !hub) {
            alert("Le paiement n'est pas disponible sur cette page.");
            return;
        }
        if (manuel) manuel.style.display = "none";
        hub.style.display = "block";

        var erreurManuel = noeud("manual-payment-error");
        if (erreurManuel) erreurManuel.style.display = "none";

        // Commission forfaitaire : les kilos n'entrent pas dans le calcul.
        var devise = deviseUtilisateur();
        var commission = convertir(COMMISSION_XOF, "XOF", devise);
        etat.etape = "commission";
        etat.montant = Math.round(commission * 100) / 100;
        etat.devise = devise;

        var libelle = formate(etat.montant, devise);
        var ligne = String(devise).toUpperCase() === "XOF"
            ? libelle
            : libelle + " (soit " + COMMISSION_XOF + " FCFA)";

        modal.classList.remove("hidden");
        hub.innerHTML = ''
            + '<div class="payment-selection">'
            + '  <h3 style="margin-bottom: 8px; font-weight: 600;">Comment souhaitez-vous payer ?</h3>'
            + '  <p style="color:#9ca3af; font-size:0.88rem; margin-bottom:18px;">Frais de mise en relation : <strong style="color:#fff">'
            + echapper(ligne) + '</strong></p>'
            + '  <div class="payment-methods-grid">'
            + '    <button class="method-btn-premium" id="pay-card">'
            + '      <span class="icon">💳</span>'
            + '      <div class="text-wrap"><span class="title">Carte Bancaire</span><span class="subtitle">Visa / Mastercard</span></div>'
            + '    </button>'
            + '    <button class="method-btn-premium" id="pay-momo">'
            + '      <span class="icon">📱</span>'
            + '      <div class="text-wrap"><span class="title">Mobile Money</span><span class="subtitle">Orange, MTN, Wave, Moov...</span></div>'
            + '    </button>'
            + '  </div>'
            + '  <button id="btn-close-pay" style="margin-top: 20px; opacity: 0.6; font-size: 0.9rem; background: transparent; border: none; color: white; cursor: pointer;">Annuler</button>'
            + '</div>';

        var fermer = noeud("btn-close-pay");
        if (fermer) fermer.onclick = function () { modal.classList.add("hidden"); };
        var carte = noeud("pay-card");
        if (carte) carte.onclick = function () { lancer("card"); };
        var momo = noeud("pay-momo");
        if (momo) momo.onclick = function () { ecranMobileMoney(ligne); };
    }

    /** Ecran Mobile Money : le numero suffit, l'operateur est deduit. */
    function ecranMobileMoney(ligneCommission) {
        var hub = noeud("payment-modal-container");
        if (!hub) return;
        var pays = {
            "+225": { nom: "Côte d'Ivoire", rails: [["orange_money", "Orange Money"], ["mtn_money", "MTN MoMo"], ["moov_money", "Moov Money"], ["wave", "Wave"]] },
            "+221": { nom: "Sénégal", rails: [["orange_money", "Orange Money"], ["free_money", "Free Money"], ["wave", "Wave"]] },
            "+229": { nom: "Bénin", rails: [["mtn_money", "MTN MoMo"], ["moov_money", "Moov Money"]] },
            "+226": { nom: "Burkina Faso", rails: [["orange_money", "Orange Money"], ["wave", "Wave"], ["moov_money", "Moov Money"], ["mobicash", "Mobicash"]] },
            "+223": { nom: "Mali", rails: [["orange_money", "Orange Money"], ["mobicash", "Mobicash"]] },
            "+228": { nom: "Togo", rails: [["moov_money", "Moov Money"], ["togocel", "Togocom / T-Money"]] },
            "+227": { nom: "Niger", rails: [["airtel_money", "Airtel Money"]] },
            "+245": { nom: "Guinée-Bissau", rails: [["orange_money", "Orange Money"]] },
            "+224": { nom: "Guinée", rails: [["orange_money", "Orange Money"]] },
            "+237": { nom: "Cameroun", rails: [["orange_money", "Orange Money"], ["mtn_money", "MTN MoMo"]] },
            "+242": { nom: "Congo", rails: [["airtel_money", "Airtel Money"], ["mtn_money", "MTN MoMo"]] },
            "+241": { nom: "Gabon", rails: [["airtel_money", "Airtel Money"]] },
            "+243": { nom: "RD Congo", rails: [["airtel_money", "Airtel Money"], ["orange_money", "Orange Money"], ["mpesa", "M-Pesa"]] },
            "+254": { nom: "Kenya", rails: [["mpesa", "M-Pesa"]] },
            "+256": { nom: "Ouganda", rails: [["airtel_money", "Airtel Money"], ["mtn_money", "MTN MoMo"]] },
            "+250": { nom: "Rwanda", rails: [["airtel_money", "Airtel Money"], ["mtn_money", "MTN MoMo"]] },
            "+260": { nom: "Zambie", rails: [["mtn_money", "MTN MoMo"], ["zamtel_kwacha", "Zamtel Kwacha"]] },
            "+232": { nom: "Sierra Leone", rails: [["orange_money", "Orange Money"]] }
        };

        hub.innerHTML = ''
            + '<div style="animation: fadeIn 0.3s ease;">'
            + '  <button id="btn-back-choice" style="background: transparent; border: none; color: #aaa; margin-bottom: 20px; cursor: pointer;">← Retour</button>'
            + '  <h3 style="margin-bottom: 6px;">Payer par Mobile Money</h3>'
            + '  <p style="color: #9ca3af; font-size: 0.82rem; margin-bottom: 14px;">Saisissez votre numéro : la demande de paiement arrive directement sur votre téléphone. Rien à ressaisir ensuite.</p>'
            + '  <div style="background: rgba(255,255,255,0.05); padding: 8px 12px; border-radius: 12px; margin-bottom: 8px; border: 1px solid rgba(255,255,255,0.1);">'
            + '    <input type="tel" id="momo-phone" placeholder="+225 07 00 00 00 00" autocomplete="tel" inputmode="tel" style="width: 100%; font-size: 1.1rem; background: transparent; border: none; color: white; outline: none; padding: 8px 0;">'
            + '  </div>'
            + '  <p id="momo-error" style="color: #f87171; font-size: 0.8rem; min-height: 18px;"></p>'
            + '  <p style="color:#9ca3af; font-size:0.82rem; margin-bottom:10px;">À payer : <strong style="color:#fff">'
            + echapper(ligneCommission) + '</strong> — la demande part dès que votre numéro est complet.</p>'
            + '  <div id="momo-routing-zone"></div>'
            + '</div>';

        var retour = noeud("btn-back-choice");
        if (retour) retour.onclick = function () { ouvrir({ reservationId: etat.reservationId, totalAmount: etat.totalAmount }); };

        var champ = noeud("momo-phone");
        var zone = noeud("momo-routing-zone");
        var erreur = noeud("momo-error");
        var dernierRail = { valeur: "" };

        function peindreRails() {
            var chiffres = String(champ && champ.value || "").replace(/[^\d]/g, "");
            var prefixe = Object.keys(pays).filter(function (cle) {
                return chiffres.indexOf(cle.slice(1)) === 0;
            })[0];
            if (!prefixe) {
                if (zone) zone.innerHTML = "";
                if (erreur) erreur.textContent = chiffres.length > 6 ? "Indicatif non reconnu." : "";
                return;
            }
            if (erreur) erreur.textContent = "";
            if (dernierRail.valeur === prefixe) return;
            dernierRail.valeur = prefixe;
            if (zone) {
                zone.innerHTML = pays[prefixe].rails.map(function (r) {
                    return '<button class="method-btn-premium rail-choice" data-rail="' + r[0] + '" style="width:100%; margin-top:8px;">'
                        + '<div class="text-wrap"><span class="title">' + echapper(r[1]) + '</span>'
                        + '<span class="subtitle">' + echapper(pays[prefixe].nom) + '</span></div></button>';
                }).join("");
                Array.prototype.forEach.call(zone.querySelectorAll(".rail-choice"), function (b) {
                    b.onclick = function () { lancer(b.getAttribute("data-rail"), champ.value, b); };
                });
            }
        }

        if (champ) champ.addEventListener("input", peindreRails);
    }

    /** Lance le paiement : la fonction serveur, puis on suit le resultat. */
    function lancer(rail, telephone, bouton) {
        if (!etat.reservationId) return;
        var texte = bouton ? bouton.innerHTML : "";
        if (bouton) { bouton.innerHTML = '<span class="spinner"></span> Connexion...'; bouton.style.pointerEvents = "none"; }

        var body = { reservationId: etat.reservationId, rail: rail };
        if (telephone) body.phone = String(telephone).replace(/\s+/g, "");

        window.CCCommon.api("/api/payments/initiate", { method: "POST", body: body }).then(function (resultat) {
            if (bouton) { bouton.innerHTML = texte; bouton.style.pointerEvents = ""; }
            if (!resultat || resultat.success === false || resultat.error) {
                alert((resultat && resultat.error) || "Paiement indisponible pour le moment.");
                return;
            }
            if (resultat.paymentUrl) { window.location.href = resultat.paymentUrl; return; }
            surveiller(resultat);
        }).catch(function (err) {
            if (bouton) { bouton.innerHTML = texte; bouton.style.pointerEvents = ""; }
            alert("Erreur: " + ((err && err.message) || "Service momentanément indisponible."));
        });
    }

    /** Ecran d'attente : « validez sur votre telephone », verification cote serveur. */
    function surveiller(info) {
        var modal = noeud("split-payment-modal");
        var hub = noeud("payment-modal-container");
        if (!hub) { alert("Validez la demande de paiement reçue sur votre téléphone."); return; }

        var montantAffiche = info && info.amount ? formate(info.amount, info.currency) : "";
        hub.innerHTML = ''
            + '<div style="text-align:center; padding: 10px 4px;">'
            + '  <div style="font-size: 2.4rem; margin-bottom: 10px;">📲</div>'
            + '  <h3 style="margin-bottom: 8px;">Validez sur votre téléphone</h3>'
            + '  <p style="color:#9ca3af; font-size:0.88rem; line-height:1.5; margin-bottom: 14px;">'
            + '    Une demande de paiement' + (montantAffiche ? ' de <strong>' + echapper(montantAffiche) + '</strong>' : '')
            + '    a été envoyée au <strong>' + echapper(String((info && info.phone) || "")) + '</strong>.<br>'
            + '    Confirmez-la dans l\'application ou par le code USSD de votre opérateur.'
            + '  </p>'
            + (info && info.otpInstructions ? '<p style="color:#fbbf24; font-size:0.82rem; margin-bottom:12px;">' + echapper(info.otpInstructions) + '</p>' : '')
            + '  <p id="direct-wait-status" style="color:#34d399; font-size:0.85rem; min-height:20px;">En attente de la confirmation…</p>'
            + '  <button type="button" id="direct-wait-close" style="margin-top: 16px; background: transparent; border: none; color: #aaa; font-size: 0.85rem; cursor: pointer;">Fermer</button>'
            + '</div>';

        var fermer = noeud("direct-wait-close");
        if (fermer) fermer.onclick = function () { modal.classList.add("hidden"); };

        var statut = noeud("direct-wait-status");
        var debut = Date.now();
        var tick = function () {
            if (!document.body.contains(hub) || modal.classList.contains("hidden")) return;
            window.CCCommon.api("/api/payments/verify", {
                method: "POST",
                body: { reservationId: etat.reservationId }
            }).then(function (rep) {
                var confirme = rep && (rep.paid === true || rep.success === true || /paid|paye/i.test(String(rep.status || "")));
                if (confirme) {
                    if (statut) { statut.textContent = "✓ Paiement confirmé. Merci !"; statut.style.color = "#34d399"; }
                    setTimeout(function () {
                        if (modal) modal.classList.add("hidden");
                        var evenement = new CustomEvent("cc:paiement-confirme", { detail: { reservationId: etat.reservationId } });
                        document.dispatchEvent(evenement);
                    }, 1200);
                    return;
                }
                if (Date.now() - debut > 180000) {
                    if (statut) { statut.textContent = "Toujours en attente. Vous pouvez fermer et recharger la page."; statut.style.color = "#fbbf24"; }
                    return;
                }
                setTimeout(tick, 4000);
            }).catch(function () {
                setTimeout(tick, 6000);
            });
        };
        setTimeout(tick, 3000);
    }

    window.CCPaiementCommission = {
        ouvrir: ouvrir,
        etat: etat,
        COMMISSION_XOF: COMMISSION_XOF,

        /**
         * Monte la modale dans la page si elle n'y est pas encore.
         * Le chat ne la contient plus : elle est creee ici, une seule fois, avec le
         * meme markup que la page du lien. C'est ce qui evite deux implementations.
         */
        monter: function monter() {
            if (noeud("split-payment-modal")) return true;
            if (!document.body) return false;
            var hote = document.createElement("div");
            hote.innerHTML = ''
                + '<div id="split-payment-modal" class="modal hidden" role="dialog" aria-modal="true">'
                + '  <div class="modal-card" style="width: min(380px, calc(100vw - 32px)); max-height: 95vh; overflow-y: auto;">'
                + '    <button id="split-payment-close" class="close-modal" aria-label="Fermer">x</button>'
                + '    <div id="payment-modal-container"></div>'
                + '    <div id="manual-payment-panel" style="display:none; padding: 4px 4px 8px;">'
                + '      <h3 id="manual-payment-title" style="margin: 0 0 8px; font-weight: 700;">Preuve de paiement</h3>'
                + '      <p id="manual-payment-hint" style="margin: 0 0 16px; color: var(--muted, #9ca3af); font-size: 0.88rem; line-height: 1.5;">Televersez une capture du virement ou du paiement mobile effectue.</p>'
                + '      <input type="file" id="split-payment-receipt" accept="image/png,image/jpeg,image/webp" style="width:100%; padding: 12px; border-radius: 10px; border: 1px dashed rgba(255,255,255,0.25); background: rgba(255,255,255,0.04); color: #e5e7eb;">'
                + '      <p id="manual-payment-error" style="display:none; margin: 10px 0 0; color: #f87171; font-size: 0.82rem;"></p>'
                + '      <button type="button" id="split-payment-submit" class="btn primary" style="width:100%; margin-top: 16px;">Confirmer le paiement</button>'
                + '      <button type="button" id="split-payment-cancel" class="btn ghost" style="width:100%; margin-top: 10px;">Annuler</button>'
                + '    </div>'
                + '  </div>'
                + '</div>';
            var bloc = hote.firstElementChild;
            document.body.appendChild(bloc);
            var croix = noeud("split-payment-close");
            if (croix) croix.addEventListener("click", function () { bloc.classList.add("hidden"); });
            return true;
        }
    };
})();
