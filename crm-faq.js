/* ============================================================
   ColisConnect — catalogue de la FAQ cargo (28/12/2026)
   Le meme catalogue sert aux DEUX pages :
   - crm.html (le cargo repond a chaque question)
   - crm-client.html (le client lit les reponses de SON cargo)
   Une reponse vide n'est jamais montree au client.
   Les questions viennent des messages reels recus par les cargos ;
   elles sont rangees en 6 categories (dates, tarifs, produits,
   conditions d'envoi, paiement, reception).
   ============================================================ */
(function () {
    "use strict";

    var QUESTIONS = [
        { cle: "q1", categorie: "Dates", question: "Quelle est la date de votre prochain départ ?" },
        { cle: "q2", categorie: "Dates", question: "Quelle est la date limite de dépôt des colis ?" },
        { cle: "q3", categorie: "Tarifs", question: "Combien coûte l'expédition d'un colis normal ?" },
        { cle: "q4", categorie: "Tarifs", question: "Quel est le tarif pour les téléphones ?" },
        { cle: "q5", categorie: "Tarifs", question: "Quel est le tarif pour les ordinateurs et les tablettes ?" },
        { cle: "q6", categorie: "Tarifs", question: "Quel est le tarif pour les colis contenant des batteries ?" },
        { cle: "q10", categorie: "Tarifs", question: "Comment calculez-vous le prix d'expédition ?" },
        { cle: "q7", categorie: "Produits", question: "Quels sont les produits acceptés ?" },
        { cle: "q8", categorie: "Produits", question: "Quels sont les produits interdits ?" },
        { cle: "q9", categorie: "Produits", question: "Acceptez-vous les produits liquides ?" },
        { cle: "q11", categorie: "Conditions d'envoi", question: "Quelles informations faut-il inscrire sur le colis ?" },
        { cle: "q12", categorie: "Conditions d'envoi", question: "Est-il obligatoire d'envoyer une photo du colis ?" },
        { cle: "q13", categorie: "Conditions d'envoi", question: "La réservation est-elle obligatoire avant le dépôt ?" },
        { cle: "q14", categorie: "Paiement", question: "Comment et quand faut-il payer les frais d'expédition ?" },
        { cle: "q15", categorie: "Réception", question: "Comment confirmer la réception de mon colis ?" }
    ];

    function sansAccents(texte) {
        return String(texte || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    }

    // Questions dont la reponse existe (objet { q1: "texte", ... })
    function repondues(reponses) {
        return QUESTIONS.filter(function (q) {
            return reponses && String(reponses[q.cle] || "").trim() !== "";
        });
    }

    // Filtre par mots (recherche client) : chaque mot doit apparaitre dans la
    // question ou dans la reponse, accents et casse ignores.
    function filtrer(liste, reponses, recherche) {
        var mots = sansAccents(recherche).split(/\s+/).filter(Boolean);
        if (!mots.length) return liste;
        return liste.filter(function (q) {
            var texte = sansAccents(q.question + " " + (reponses[q.cle] || ""));
            return mots.every(function (m) { return texte.indexOf(m) !== -1; });
        });
    }

    window.CCFaq = {
        questions: QUESTIONS,
        repondues: repondues,
        filtrer: filtrer
    };
})();
