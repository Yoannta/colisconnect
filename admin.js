
(() => {
    const state = {
        token: localStorage.getItem("cc_auth_token") || "",
        user: null,
        usersQuery: "",
        offersQuery: "",
        offersPendingOnly: false,
        loading: false,
        pendingReload: false,
        loadingAi: false,
        userRows: [],
        risqueRows: [],
        risqueSearch: "",
        risqueTarget: null
    };

    const els = {
        userChip: document.getElementById("admin-user-chip"),
        loginBtn: document.getElementById("admin-login-btn"),
        logoutBtn: document.getElementById("admin-logout-btn"),
        guard: document.getElementById("admin-guard"),
        content: document.getElementById("admin-content"),

        refreshBtn: document.getElementById("admin-refresh-btn"),
        approvalsCard: document.getElementById("admin-approvals-card"),
        approvalsBadge: document.getElementById("admin-approvals-badge"),
        approvalsNote: document.getElementById("admin-approvals-note"),
        stats: document.getElementById("admin-stats"),
        daysInput: document.getElementById("admin-days"),
        reloadAnalyticsBtn: document.getElementById("admin-reload-analytics-btn"),
        analytics: document.getElementById("admin-analytics"),

        usersQ: document.getElementById("admin-users-q"),
        usersSearchBtn: document.getElementById("admin-users-search-btn"),
        usersBody: document.getElementById("admin-users-body"),

        offersQ: document.getElementById("admin-offers-q"),
        offersSearchBtn: document.getElementById("admin-offers-search-btn"),
        offersPendingBtn: document.getElementById("admin-offers-pending-btn"),
        offersBody: document.getElementById("admin-offers-body"),

        reservationsBody: document.getElementById("admin-reservations-body"),
        conversationsBody: document.getElementById("admin-conversations-body"),

        blockType: document.getElementById("admin-block-type"),
        blockValue: document.getElementById("admin-block-value"),
        blockReason: document.getElementById("admin-block-reason"),
        blockDuration: document.getElementById("admin-block-duration"),
        blockCreateBtn: document.getElementById("admin-block-create-btn"),
        blocksBody: document.getElementById("admin-blocks-body"),
        loginRateNote: document.getElementById("admin-login-rate-note"),

        flagEntityType: document.getElementById("admin-flag-entity-type"),
        flagEntityId: document.getElementById("admin-flag-entity-id"),
        flagReason: document.getElementById("admin-flag-reason"),
        flagCreateBtn: document.getElementById("admin-flag-create-btn"),
        flagsBody: document.getElementById("admin-flags-body"),

        auditBody: document.getElementById("admin-audit-body"),
        toast: document.getElementById("admin-toast"),
        platformQrInput: document.getElementById("admin-platform-qr-input"),
        platformQrPreview: document.getElementById("admin-platform-qr-preview"),
        platformQrSaveBtn: document.getElementById("admin-platform-qr-save-btn"),

        risqueAttenteBody: document.getElementById("admin-risque-attente-body"),
        risqueRefreshBtn: document.getElementById("admin-risque-refresh"),
        risqueSearch: document.getElementById("admin-risque-search"),
        risqueCauseModal: document.getElementById("risque-cause-modal"),
        risqueCauseClose: document.getElementById("risque-cause-close"),
        risqueCauseNom: document.getElementById("risque-cause-nom"),
        risqueCauseTexte: document.getElementById("risque-cause-texte"),
        risqueAddModal: document.getElementById("admin-risque-add-modal"),
        risqueAddClose: document.getElementById("admin-risque-add-close"),
        risqueAddNom: document.getElementById("admin-risque-add-nom"),
        risqueAddPrenom: document.getElementById("admin-risque-add-prenom"),
        risqueAddCause: document.getElementById("admin-risque-add-cause"),
        risqueAddErreur: document.getElementById("admin-risque-add-erreur"),
        risqueAddCancel: document.getElementById("admin-risque-add-cancel"),
        risqueAddSubmit: document.getElementById("admin-risque-add-submit"),

        aiBadge: document.getElementById("admin-ai-badge"),
        aiLogsBody: document.getElementById("admin-ai-logs-body"),
        aiRefreshBtn: document.getElementById("admin-ai-refresh-btn"),

        aiChatHistory: document.getElementById("admin-ai-chat-history"),
        aiChatInput: document.getElementById("admin-ai-input"),
        aiChatSendBtn: document.getElementById("admin-ai-send-btn")
    };

    const sectionTitles = {
        dashboard: "Tableau de bord",
        users: "Gestion des Utilisateurs",
        offers: "Gestion des Offres",
        moderation: "Modération & Flags",
        "ai-moderation": "Modération IA (DeepSeek)",
        "ai-assistant": "Assistant IA (God Mode)",
        "risque-attente": "Signalements en attente",
        security: "Sécurité & Blocages",
        audit: "Journal d'Audit"
    };

    function updateSection(sectionId) {
        document.querySelectorAll(".content-section").forEach(s => s.classList.remove("active"));
        const target = document.getElementById(`section-${sectionId}`);
        if (target) target.classList.add("active");
        document.querySelectorAll(".side-link").forEach(l => l.classList.toggle("active", l.dataset.section === sectionId));
        const titleEl = document.getElementById("current-section-title");
        if (titleEl) titleEl.textContent = sectionTitles[sectionId] || "Admin";
        const main = document.querySelector(".admin-main");
        if (main) main.scrollTop = 0;
    }

    function escapeHtml(value) {
        if (value === null || value === undefined) return "";
        return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
    }

    function fmtDate(value) {
        if (!value) return "-";
        const d = new Date(value);
        if (Number.isNaN(d.getTime())) return String(value);
        return d.toLocaleDateString("fr-FR", { year: "numeric", month: "2-digit", day: "2-digit" });
    }

    function fmtDateTime(value) {
        if (!value) return "-";
        const d = new Date(value);
        if (Number.isNaN(d.getTime())) return String(value);
        return d.toLocaleString("fr-FR", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
    }

    function showToast(message) {
        if (!els.toast) return;
        els.toast.textContent = message;
        els.toast.classList.remove("hidden");
        window.clearTimeout(showToast.timer);
        showToast.timer = window.setTimeout(() => els.toast.classList.add("hidden"), 3200);
    }

    function statusBadge(status) {
        const key = String(status || "").toLowerCase();
        const label = (key === "voyageur_paye") ? "Attente reversement"
            : (key === "colisconnect_paye") ? "Payé"
            : (key === "restreint") ? "Suspendu"
            : (key || "-");
        let cls = "";
        if (["active", "accepted", "agreed", "delivered", "ok", "resolved", "colisconnect_paye"].includes(key)) cls = "ok";
        if (["pending", "in_transit", "open", "matched", "hidden", "verified", "restreint"].includes(key)) cls = "warn";
        if (["canceled", "refused", "suspended", "blocked", "unverified", "voyageur_paye"].includes(key)) cls = "danger";
        return `<span class="status-badge ${cls}">${escapeHtml(label)}</span>`;
    }

    function formatMissingFields(fields) {
        const rows = Array.isArray(fields) ? fields : [];
        const labels = [];
        if (rows.includes("phoneNumber")) labels.push("tel");
        if (rows.includes("identityDocument")) labels.push("piece");
        if (rows.includes("profilePhoto")) labels.push("photo");
        return labels.join(", ");
    }

    async function api(path, options = {}) {
        if (!window.CCCommon || !window.CCCommon.api) {
            throw new Error("Bridge CCCommon non initialisé.");
        }
        return window.CCCommon.api(path, { ...options, auth: options.auth !== false });
    }

    function setSession(token, user) {
        state.token = token || "";
        state.user = user || null;
        // [FIX] La cle reelle du site est cc_auth_token, pas cc_token : la
        // deconnexion admin laissait donc le jeton actif et la session revenait.
        if (state.token) {
            localStorage.setItem("cc_auth_token", state.token);
        } else {
            localStorage.removeItem("cc_auth_token");
            localStorage.removeItem("cc_refresh_token");
        }
        updateAuthUi();
    }

    function clearSession() {
        setSession("", null);
    }

    function updateAuthUi() {
        const authed = Boolean(state.user && state.token);
        if (authed) {
            if (els.userChip) {
                const role = String(state.user.role || "user").toLowerCase();
                els.userChip.textContent = `${state.user.fullName || state.user.email} (${role})`;
                els.userChip.classList.remove("hidden");
            }
            els.loginBtn?.classList.add("hidden");
            els.logoutBtn?.classList.remove("hidden");
        } else {
            if (els.userChip) {
                els.userChip.textContent = "";
                els.userChip.classList.add("hidden");
            }
            els.loginBtn?.classList.remove("hidden");
            els.logoutBtn?.classList.add("hidden");
        }
    }

    function setGuardMode(enabled) {
        els.guard?.classList.toggle("hidden", !enabled);
        els.content?.classList.toggle("hidden", enabled);
    }

    async function restoreSession() {
        if (!state.token) {
            setGuardMode(true);
            updateAuthUi();
            return;
        }
        try {
            const me = await api("/api/auth/me");
            setSession(state.token, me.user);
        } catch {
            clearSession();
            setGuardMode(true);
        }
    }

    function parseJsonText(value) {
        if (!value) return "";
        try {
            const parsed = JSON.parse(value);
            return Object.entries(parsed).map(([k, v]) => `${k}:${String(v)}`).join(" | ");
        } catch {
            return String(value);
        }
    }

    function renderOverview(overview) {
        if (!els.stats) return;
        const pendingApprovals = Number(overview.pendingApprovals || 0);
        const items = [
            ["Users", overview.users],
            ["Users actifs", overview.activeUsers],
            ["Users suspendus", overview.suspendedUsers],
            ["Approbations en attente", pendingApprovals],
            ["Offres", overview.offers],
            ["Offres actives", overview.activeOffers],
            ["Offres cachees", overview.hiddenOffers],
            ["Offres annulees", overview.canceledOffers],
            ["Demandes colis", overview.parcelRequests],
            ["Reservations", overview.reservations],
            ["Reservations pending", overview.pendingReservations],
            ["Accords", overview.agreedReservations],
            ["Conversations", overview.conversations],
            ["Chats suspendus", overview.suspendedConversations],
            ["Offres non verifiees", overview.unverifiedOffers],
            ["Flags ouverts", overview.openFlags],
            ["IP bloquees", overview.blockedIps],
            ["Emails bloques", overview.blockedEmails],
            ["Commissions Totales", `${overview.totalCommission || 0} ¥`],
            ["Volume P2P Total", `${overview.volumeP2P || 0} ¥`],
            ["Rate offre->chat", `${overview.offerToChatRate || 0}%`],
            ["Rate chat->accord", `${overview.chatToAgreementRate || 0}%`]
        ];
        els.stats.innerHTML = items.map(([label, value]) => `<article class="stat-card"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value ?? 0)}</strong></article>`).join("\n");

        if (els.approvalsCard) {
            els.approvalsCard.classList.remove("hidden");
        }
        if (els.approvalsBadge) {
            els.approvalsBadge.textContent = String(pendingApprovals);
        }
        if (els.approvalsNote) {
            els.approvalsNote.textContent = pendingApprovals > 0
                ? `${pendingApprovals} approbation(s) utilisateur en attente.`
                : "Aucune approbation en attente.";
        }
    }

    function renderAnalytics(payload) {
        if (!els.analytics) return;
        const points = Array.isArray(payload?.points) ? payload.points : [];
        if (!points.length) {
            els.analytics.innerHTML = '<div class="empty-card">Aucune donnee.</div>';
            return;
        }
        els.analytics.innerHTML = points.map((item) => `<article class="mini-bar"><span class="day">${escapeHtml(item.day)}</span><span class="val">U:${escapeHtml(item.users)}</span><span class="val">O:${escapeHtml(item.offers)}</span><span class="val">C:${escapeHtml(item.conversations)}</span><span class="val">A:${escapeHtml(item.agreements)}</span></article>`).join("\n");
    }

    // 19/12/2026 — une personne peut avoir un risque actif (admin ou litige)
    // rattache a son profil : bouton Risque eclaire + ligne RISQUE ID dans Activite.
    function risquesPourCible(cibleId) {
        return (state.risqueRows || []).filter((r) =>
            String(r.cible_id || "") === String(cibleId || "") &&
            String(r.statut || "").toLowerCase() !== "annule"
        );
    }

    function renderUsers(resp) {
        if (!els.usersBody) return;
        const users = Array.isArray(resp?.items) ? resp.items : [];
        state.userRows = users;
        if (!users.length) {
            els.usersBody.innerHTML = '<tr><td colspan="9">Aucun utilisateur.</td></tr>';
            return;
        }
        const currentAdminEmail = String(state.user?.email || "").toLowerCase();
        const isSpecialApprover = currentAdminEmail === "yoann.tato@gmail.com";
        els.usersBody.innerHTML = users.map((u) => {
            // is_active peut etre null/absent : on ne doit pas afficher « suspendu »
            // pour un compte simplement non renseigne.
            const active = !(u.isActive === false || u.isActive === 0 || u.isActive === "false");
            const restreint = Boolean(u.restreint);
            const role = String(u.role || "user").toLowerCase();
            // Progression reelle (meme ponderation que CCCommon.getProfileCompletion)
            // au lieu du 50 % code en dur.
            const completion = Math.min(100,
                (u.full_name || u.fullName ? 15 : 0) +
                (u.country ? 15 : 0) +
                (String(u.phone_number || u.phoneNumber || "").trim().length >= 8 ? 35 : 0) +
                (u.identity_document || u.identityDocument ? 35 : 0));
            const isVerified = Boolean(u.isVerified);
            const missingFields = [];
            if (!(u.full_name || u.fullName)) missingFields.push("fullName");
            if (!u.country) missingFields.push("country");
            if (String(u.phone_number || u.phoneNumber || "").trim().length < 8) missingFields.push("phoneNumber");
            if (!(u.identity_document || u.identityDocument)) missingFields.push("identityDocument");
            const missing = formatMissingFields(missingFields);
            const activity = `Offres:${u.offersCount || 0} | Reserv:${u.reservationsCount || 0} | Chats:${u.conversationsCount || 0} | Last:${fmtDateTime(u.lastSeenAt)}`;
            const risques = risquesPourCible(u.id);
            const risqueActif = risques.length > 0;
            const lignesRisque = risques.map((r) => `RISQUE ID : ${escapeHtml(String(r.id))}`).join("<br>");
            const activityHtml = `${escapeHtml(activity)}${lignesRisque ? `<br><span class="admin-risque-id">${lignesRisque}</span>` : ""}`;
            const risqueTitle = risqueActif ? ` title="Risque actif — RISQUE ID : ${escapeHtml(String(risques[0].id))}"` : "";

            const verifyBtn = isVerified
                ? `<button class="btn ghost sm" data-user-verify="${escapeHtml(u.id)}" data-target-verified="0">Desapprouver</button>`
                : `<button class="btn primary sm" data-user-verify="${escapeHtml(u.id)}" data-target-verified="1" title="Approuver utilisateur">Approuver</button>`;

            const currentProfileType = u.profileType || "";
            const profileTypeSelect = `
                <select class="admin-profile-type-select" data-user-id="${escapeHtml(u.id)}" style="background: rgba(15, 34, 72, 0.8); border: 1px solid var(--adm-border); color: #fff; border-radius: 4px; padding: 4px; font-size: 0.85rem; outline: none;">
                    <option value="" ${currentProfileType === "" ? "selected" : ""}>Aucun</option>
                    <option value="client" ${currentProfileType === "client" ? "selected" : ""}>Client</option>
                    <option value="traveler" ${currentProfileType === "traveler" ? "selected" : ""}>Voyageur</option>
                    <option value="cargo" ${currentProfileType === "cargo" ? "selected" : ""}>Cargo</option>
                </select>
                <div style="font-size: 0.75rem; color: var(--adm-text-soft); margin-top: 4px;">Complété: ${escapeHtml(completion)}%${missing ? ` (manque: ${escapeHtml(missing)})` : ""}</div>
            `;

            return `<tr>
<td>#${escapeHtml(u.id)}</td>
<td>${escapeHtml(u.fullName)}</td>
<td>${escapeHtml(u.country || "-")}</td>
<td>${escapeHtml(u.email || (u.id ? u.id.substring(0, 8) + "..." : "-"))}</td>
<td>${statusBadge(role)}</td>
<td>${statusBadge(active ? "active" : "suspended")} ${restreint ? statusBadge("restreint") : ""} ${statusBadge(isVerified ? "verified" : "unverified")}</td>
<td>${profileTypeSelect}</td>
<td>${activityHtml}</td>
<td><div class="admin-actions">
${verifyBtn}
<button class="btn primary sm" data-user-contact="${escapeHtml(u.id)}" data-user-name="${escapeHtml(u.fullName || u.full_name || "Utilisateur")}">Contacter</button>
<button class="btn ghost sm admin-risque-btn${risqueActif ? " is-active" : ""}" data-user-risque="${escapeHtml(u.id)}" aria-pressed="${risqueActif ? "true" : "false"}"${risqueTitle}>Risque</button>
${restreint
    ? `<button class="btn warn sm" data-user-restriction="${escapeHtml(u.id)}" data-active="0">Lever la suspension</button>`
    : (active
        ? `<button class="btn ghost sm" data-user-restriction="${escapeHtml(u.id)}" data-active="1">Suspendre</button>`
        : `<button class="btn ghost sm" data-user-toggle="${escapeHtml(u.id)}" data-target-active="1">Activer (connexion)</button>`)}
<button class="btn ghost sm" data-user-role="${escapeHtml(u.id)}" data-target-role="${role === "admin" ? "user" : "admin"}">${role === "admin" ? "Retirer admin" : "Rendre admin"}</button>
<button class="btn ghost sm" data-user-logout="${escapeHtml(u.id)}">Forcer logout</button>
<button class="btn danger sm" data-user-delete="${escapeHtml(u.id)}">Supprimer</button>
</div></td>
</tr>`;
        }).join("\n");
    }

    function renderOffers(resp) {
        if (!els.offersBody) return;
        const offers = Array.isArray(resp?.items) ? resp.items : Array.isArray(resp) ? resp : [];
        if (!offers.length) {
            els.offersBody.innerHTML = '<tr><td colspan="8">Aucune offre.</td></tr>';
            return;
        }
        els.offersBody.innerHTML = offers.map((o) => {
            const status = String(o.status || "active").toLowerCase();
            const isVerified = Boolean(o.isVerified);
            const nextStatus = status === "active" ? "hidden" : "active";
            return `<tr>
<td>#${escapeHtml(o.id)}</td>
<td>${escapeHtml(o.ownerName)}</td>
<td>${escapeHtml(o.origin)} -> ${escapeHtml(o.destination)}</td>
<td>${escapeHtml(fmtDate(o.departureDate))}</td>
<td>${escapeHtml(o.pricePerKg)} ${escapeHtml(o.baseCurrency || o.base_currency || "EUR")}</td>
<td>${statusBadge(status)}</td>
<td>${isVerified ? statusBadge("verified") : '<button class="btn ghost sm" data-offer-verify="' + escapeHtml(o.id) + '">Verifier</button>'}</td>
<td><div class="admin-actions">
<button class="btn ghost sm" data-offer-status="${escapeHtml(o.id)}" data-target-status="${escapeHtml(nextStatus)}">${nextStatus === "hidden" ? "Cacher" : "Activer"}</button>
<button class="btn ghost sm" data-offer-status="${escapeHtml(o.id)}" data-target-status="canceled">Annuler</button>
<button class="btn danger sm" data-offer-delete="${escapeHtml(o.id)}">Supprimer</button>
</div></td>
</tr>`;
        }).join("\n");
    }

    function renderReservations(rows) {
        if (!els.reservationsBody) return;
        const items = Array.isArray(rows) ? rows : [];
        if (!items.length) {
            els.reservationsBody.innerHTML = '<tr><td colspan="7">Aucune reservation.</td></tr>';
            return;
        }
        els.reservationsBody.innerHTML = items.map((r) => {
            const chatLabel = r.chatThreadId ? (r.chatSuspended ? statusBadge("suspended") : statusBadge("active")) : statusBadge("none");
            const chatActions = r.chatThreadId
                ? `${Number(r.chatSuspended) === 1 ? `<button class="btn ghost sm" data-res-chat-resume="${r.id}">Reactiver chat</button>` : `<button class="btn ghost sm" data-res-chat-suspend="${r.id}">Suspendre chat</button>`}<button class="btn ghost sm" data-res-chat-delete="${r.id}">Supprimer chat</button>`
                : "";
            const agreementBtn = String(r.status || "") === "agreed" ? `<button class="btn ghost sm" data-res-agreement-suspend="${r.id}">Suspendre accord</button>` : "";
            return `<tr>
<td>#${escapeHtml(r.id)}</td>
<td>${escapeHtml(r.requesterName)}</td>
<td>${escapeHtml(r.offerOwnerName)}</td>
<td>${escapeHtml(r.destination)}</td>
<td>${statusBadge(r.status)}</td>
<td>${chatLabel}</td>
<td><div class="admin-actions">
<button class="btn primary sm" data-res-force-status="${r.id}">Forcer statut</button>
${chatActions}
${agreementBtn}
</div></td>
</tr>`;
        }).join("\n");
    }

    function renderConversations(rows) {
        if (!els.conversationsBody) return;
        const items = Array.isArray(rows) ? rows : [];
        if (!items.length) {
            els.conversationsBody.innerHTML = '<tr><td colspan="7">Aucune conversation.</td></tr>';
            return;
        }
        els.conversationsBody.innerHTML = items.map((c) => {
            const suspendAction = Number(c.isSuspended) === 1
                ? `<button class="btn ghost sm" data-thread-resume="${escapeHtml(c.id)}">Reactiver</button>`
                : `<button class="btn ghost sm" data-thread-suspend="${escapeHtml(c.id)}">Suspendre</button>`;
            return `<tr>
<td>${escapeHtml(c.id)}</td>
<td>#${escapeHtml(c.reservationId)}</td>
<td>${escapeHtml(c.requesterName)} / ${escapeHtml(c.offerOwnerName)}</td>
<td>${statusBadge(Number(c.isSuspended) === 1 ? "suspended" : "active")}</td>
<td>${escapeHtml(c.messageCount || 0)}</td>
<td>${escapeHtml(c.preview || "")}</td>
<td><div class="admin-actions">${suspendAction}<button class="btn danger sm" data-thread-delete="${escapeHtml(c.id)}">Supprimer</button></div></td>
</tr>`;
        }).join("\n");
    }

    function renderBlocks(rows, rate) {
        if (els.loginRateNote) {
            // Aucune table de blocages en mode cloud : on l'affiche clairement au
            // lieu de laisser croire que la liste est simplement vide.
            els.loginRateNote.textContent = "Gestion des blocages IP/email non disponible en mode cloud (aucune table dédiée). Les suspensions de comptes se font dans l'onglet Utilisateurs.";
        }
        if (!els.blocksBody) return;
        const items = Array.isArray(rows) ? rows : [];
        if (!items.length) {
            els.blocksBody.innerHTML = '<tr><td colspan="6">Aucun blocage enregistre (fonction indisponible en mode cloud).</td></tr>';
            return;
        }
        els.blocksBody.innerHTML = items.map((b) => `<tr>
<td>#${escapeHtml(b.id)}</td>
<td>${escapeHtml(b.blockType)}</td>
<td>${escapeHtml(b.value)}</td>
<td>${escapeHtml(b.reason)}</td>
<td>${escapeHtml(fmtDateTime(b.expiresAt))}</td>
<td><button class="btn ghost sm" data-block-delete="${escapeHtml(b.id)}">Debloquer</button></td>
</tr>`).join("\n");
    }

    function renderFlags(rows) {
        if (!els.flagsBody) return;
        const items = Array.isArray(rows) ? rows : [];
        if (!items.length) {
            els.flagsBody.innerHTML = '<tr><td colspan="6">Aucun flag.</td></tr>';
            return;
        }
        els.flagsBody.innerHTML = items.map((f) => {
            const action = String(f.status) === "open" ? `<button class="btn ghost sm" data-flag-resolve="${escapeHtml(f.id)}">Resoudre</button>` : "-";
            return `<tr>
<td>#${escapeHtml(f.id)}</td>
<td>${escapeHtml(f.entityType)}:${escapeHtml(f.entityId)}</td>
<td>${escapeHtml(f.reason)}</td>
<td>${statusBadge(f.status)}</td>
<td>${escapeHtml(fmtDateTime(f.createdAt))}</td>
<td>${action}</td>
</tr>`;
        }).join("\n");
    }

    function renderAudit(rows) {
        if (!els.auditBody) return;
        const items = Array.isArray(rows) ? rows : [];
        if (!items.length) {
            els.auditBody.innerHTML = '<tr><td colspan="5">Journal d\'audit indisponible en mode cloud (aucune table dediee).</td></tr>';
            return;
        }
        els.auditBody.innerHTML = items.map((item) => `<tr>
<td>${escapeHtml(fmtDateTime(item.createdAt))}</td>
<td>${escapeHtml(item.adminName || "-")} (${escapeHtml(item.adminEmail || "-")})</td>
<td>${escapeHtml(item.actionType || "-")}</td>
<td>${escapeHtml(item.entityType || "-")}:${escapeHtml(item.entityId || "-")}</td>
<td>${escapeHtml(parseJsonText(item.details))}</td>
</tr>`).join("\n");
    }

    // 19/12/2026 — section « Personnes a risque en attente » (remplace Finances).
    function formatRisquePays(r) {
        if (r.nationalite) return r.nationalite;
        if (r.pays_depart || r.pays_arrivee) return `${r.pays_depart || "?"} → ${r.pays_arrivee || "?"}`;
        return "nan";
    }

    // 19/12/2026 — etat affiche : attente (creation), active (admin a confirme),
    // supprimer par admin (l'admin a annule le risque) ou supprimer par user
    // (le client a retire SA publication). L'origine vient de supprime_par.
    function etatRisque(r) {
        const s = String(r && (r.statut || r.etat) || "").toLowerCase();
        if (s === "confirme" || s === "active") return "active";
        if (s === "annule" || s === "supprimer") {
            return String(r && r.supprime_par || "").toLowerCase() === "admin"
                ? "supprimer par admin"
                : "supprimer par user";
        }
        return "attente";
    }

    function valeurRisqueOu(v, fallback) {
        const s = String(v === null || v === undefined ? "" : v).trim();
        return s && s.toLowerCase() !== "nan" && s.toLowerCase() !== "null" ? s : fallback;
    }

    function normaliserTexteRisque(v) {
        return String(v || "").trim().toLowerCase()
            .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    }

    function splitPartRisque(valeur) {
        return String(valeur || "").trim().split(/\s+/)[0] || "";
    }

    function filtrerRisques(rows) {
        const q = normaliserTexteRisque(state.risqueSearch);
        if (!q) return rows;
        const qDigits = q.replace(/\D/g, "");
        const qId = q.replace(/^#/, "");
        return rows.filter((r) => {
            const nom = normaliserTexteRisque(r.nom);
            const prenom = normaliserTexteRisque(r.prenom);
            const id = String(r.id === null || r.id === undefined ? "" : r.id).toLowerCase();
            const tel = String(r.telephone || "").replace(/\D/g, "");
            if (nom.includes(q) || prenom.includes(q)) return true;
            if (id.includes(qId)) return true;
            if (qDigits && tel && tel.includes(qDigits)) return true;
            return false;
        });
    }

    function renderRisqueEnAttente(rows) {
        state.risqueRows = Array.isArray(rows) ? rows : [];
        peindreRisqueEnAttente();
    }

    function peindreRisqueEnAttente() {
        if (!els.risqueAttenteBody) return;
        const items = filtrerRisques(state.risqueRows || []);
        if (!items.length) {
            const msg = String(state.risqueSearch || "").trim()
                ? "Aucun résultat pour cette recherche."
                : "Aucun signalement.";
            els.risqueAttenteBody.innerHTML = `<tr><td colspan="8">${escapeHtml(msg)}</td></tr>`;
            return;
        }
        els.risqueAttenteBody.innerHTML = items.map((r) => {
            const etat = etatRisque(r);
            const clsEtat = etat === "active" ? "ok" : etat.indexOf("supprimer") === 0 ? "danger" : "warn";
            const id = escapeHtml(String(r.id));
            const actions = etat === "attente"
                ? `<button type="button" class="btn primary sm" data-risque-confirmer="${id}">Confirmer le signalement</button>
<button type="button" class="btn danger sm" data-risque-annuler="${id}">Annuler le signalement</button>`
                : etat === "active"
                    ? `<button type="button" class="btn danger sm" data-risque-annuler="${id}">Annuler le signalement</button>`
                    : `<button type="button" class="btn warn sm" data-risque-retablir="${id}">Rétablir le signalement</button>`;
            const prenomPublic = String(r.prenom || splitPartRisque(r.nom) || "-");
            const nomInterne = String(r.nom || "");
            const deuxNoms = nomInterne && nomInterne !== prenomPublic;
            return `<tr data-risque-id="${id}">
<td title="ID du client ayant rempli le formulaire">${escapeHtml(r.cree_par || "-")}</td>
<td>${escapeHtml(prenomPublic)}${deuxNoms ? `<br><small style="color:#9aa4b2">${escapeHtml(nomInterne)}</small>` : ""}</td>
<td>${escapeHtml(formatRisquePays(r))}</td>
<td>${escapeHtml(valeurRisqueOu(r.telephone, "inconnu"))}</td>
<td>${escapeHtml(valeurRisqueOu(r.email, "nan"))}</td>
<td><button type="button" class="btn ghost sm" data-risque-voir="${id}">Voir les faits</button></td>
<td><span class="status-badge ${clsEtat}">${escapeHtml(etat)}</span></td>
<td><div class="admin-actions">${actions}</div></td>
</tr>`;
        }).join("\n");
    }

    async function chargerRisqueEnAttente() {
        if (!window.ccSupabase) throw new Error("Supabase indisponible");
        const { data, error } = await window.ccSupabase
            .from("personnes_risque")
            .select("id, source, statut, supprime_par, cree_par, cible_id, nom, prenom, nationalite, pays_depart, pays_arrivee, pays_inconnu, telephone, email, cause, created_at")
            .order("created_at", { ascending: true });
        if (error) throw error;
        return data || [];
    }

    function ouvrirCauseRisque(row) {
        if (!els.risqueCauseModal) return;
        if (els.risqueCauseNom) {
            const p = row.prenom || splitPartRisque(row.nom);
            const n = row.nom && row.nom !== p ? ` (nom interne : ${row.nom})` : "";
            els.risqueCauseNom.textContent = p ? `Signalement concernant : ${p}${n}` : "";
        }
        if (els.risqueCauseTexte) els.risqueCauseTexte.textContent = row.cause || "(aucune cause)";
        els.risqueCauseModal.classList.remove("hidden");
        els.risqueCauseClose?.focus();
    }

    function fermerCauseRisque() {
        els.risqueCauseModal?.classList.add("hidden");
    }

    // 19/12/2026 — action « Risque » de la section Utilisateurs : modale de cause,
    // puis RPC cc_risque_admin (source admin, statut en_attente) avec les infos du profil.
    function ouvrirAjoutRisque(user) {
        if (!els.risqueAddModal || !user) return;
        state.risqueTarget = user;
        const nom = user.fullName || user.full_name || "Utilisateur";
        const mail = String(user.email || "").trim();
        if (els.risqueAddNom) els.risqueAddNom.textContent = mail ? `${nom} — ${mail}` : nom;
        if (els.risqueAddPrenom) {
            els.risqueAddPrenom.value = splitPartRisque(nom);
            els.risqueAddPrenom.classList.remove("is-invalid");
        }
        if (els.risqueAddCause) {
            els.risqueAddCause.value = "";
            els.risqueAddCause.classList.remove("is-invalid");
        }
        if (els.risqueAddErreur) {
            els.risqueAddErreur.textContent = "Les faits sont obligatoires.";
            els.risqueAddErreur.hidden = true;
        }
        if (els.risqueAddSubmit) {
            els.risqueAddSubmit.disabled = false;
            els.risqueAddSubmit.textContent = "Enregistrer le signalement";
        }
        els.risqueAddModal.classList.remove("hidden");
        els.risqueAddPrenom?.focus();
    }

    function fermerAjoutRisque() {
        els.risqueAddModal?.classList.add("hidden");
        state.risqueTarget = null;
    }

    async function validerAjoutRisque() {
        const user = state.risqueTarget;
        if (!user) return;
        const cause = String(els.risqueAddCause?.value || "").trim();
        const nomComplet = user.fullName || user.full_name || "";
        const prenomPublic = String(els.risqueAddPrenom?.value || "").trim() || splitPartRisque(nomComplet);
        if (!cause) {
            if (els.risqueAddErreur) {
                els.risqueAddErreur.textContent = "Les faits sont obligatoires.";
                els.risqueAddErreur.hidden = false;
            }
            els.risqueAddCause?.classList.add("is-invalid");
            els.risqueAddCause?.focus();
            return;
        }
        if (!window.ccSupabase?.rpc) {
            showToast("Supabase indisponible.");
            return;
        }
        if (els.risqueAddSubmit) {
            els.risqueAddSubmit.disabled = true;
            els.risqueAddSubmit.textContent = "Enregistrement…";
        }
        try {
            const { data, error } = await window.ccSupabase.rpc("cc_risque_admin", {
                p_cible: user.id,
                p_cause: cause,
                p_nom: nomComplet,
                p_prenom: prenomPublic,
                p_email: user.email || "",
                p_telephone: user.phoneNumber || user.phone_number || user.phone_number_2 || "",
                p_nationalite: user.country || ""
            });
            if (error) throw error;
            const row = Array.isArray(data) ? data[0] : data;
            fermerAjoutRisque();
            showToast(row && row.id ? `Signalement ajouté — RISQUE ID : ${row.id}` : "Signalement ajouté.");
            await loadAll();
        } catch (error) {
            if (els.risqueAddErreur) {
                els.risqueAddErreur.textContent = error?.message || "Enregistrement impossible.";
                els.risqueAddErreur.hidden = false;
            }
            showToast(error?.message || "Enregistrement du signalement impossible.");
        } finally {
            if (els.risqueAddSubmit) {
                els.risqueAddSubmit.disabled = false;
                els.risqueAddSubmit.textContent = "Enregistrer le signalement";
            }
        }
    }

    function majRisqueStatut(id, statut, message) {
        if (!window.ccSupabase || !state.user?.id) {
            showToast("Session admin requise.");
            return Promise.resolve();
        }
        // 19/12/2026 — Retablir : supprimer (admin ou user) -> attente (ne publie
        // pas), comme un retour arriere d'etat ; Confirmer seulement depuis attente ;
        // Annuler depuis attente/active pose supprime_par='admin' (verrou cote user).
        const maintenant = new Date().toISOString();
        const patch = statut === "en_attente"
            ? { statut: "en_attente", traite_le: null, traite_par: null, supprime_par: null, raison_retrait: null }
            : statut === "annule"
                ? { statut: "annule", supprime_par: "admin", traite_le: maintenant, traite_par: state.user.id }
                : { statut: "confirme", supprime_par: null, raison_retrait: null, traite_le: maintenant, traite_par: state.user.id };
        return refreshAfterAction(async () => {
            let q = window.ccSupabase
                .from("personnes_risque")
                .update(patch)
                .eq("id", Number(id));
            if (statut === "confirme") q = q.eq("statut", "en_attente");
            else if (statut === "annule") q = q.in("statut", ["en_attente", "confirme"]);
            else q = q.eq("statut", "annule");
            const { data, error } = await q.select("id");
            if (error) throw error;
            if (!data || !data.length) throw new Error("Mise a jour refusee (droits admin ou etat incompatible).");
            // 19/12/2026 — a la confirmation, l'IA reformule la cause du client en
            // raison publique pour la carte (Edge Function risque-raison, admin).
            // Best effort : la confirmation reste valide si l'IA repond mal.
            if (statut === "confirme" && window.ccSupabase?.functions?.invoke) {
                try {
                    const ia = await window.ccSupabase.functions.invoke("risque-raison", {
                        body: { risque_id: Number(id) }
                    });
                    if (ia?.error) console.warn("Raison IA indisponible :", ia.error);
                } catch (iaError) {
                    console.warn("Raison IA indisponible :", iaError);
                }
            }
        }, message);
    }

    async function loadAll() {
        if (!state.user || String(state.user.role || "").toLowerCase() !== "admin") {
            setGuardMode(true);
            return;
        }
        if (state.loading) { state.pendingReload = true; return; }
        state.loading = true;
        state.pendingReload = false;
        showToast("Chargement des données admin...");

        try {
            setGuardMode(false);
            const days = Math.max(7, Math.min(60, Number(els.daysInput?.value || 14)));
            const usersParams = new URLSearchParams({ q: state.usersQuery, page: "1", pageSize: "120" });
            let offersData = { items: [] };
            try {
                offersData = state.offersPendingOnly
                    ? await api("/api/admin/offers/pending-verification")
                    : await api(`/api/admin/offers?${new URLSearchParams({ q: state.offersQuery, page: "1", pageSize: "160" }).toString()}`);
            } catch (offersError) {
                showToast("Offres indisponibles : " + (offersError.message || "erreur reseau"));
            }

            // allSettled : avant, une seule requete en echec (RLS, reseau) vidait
            // TOUTE la console admin et laissait les anciennes donnees a l'ecran.
            const calls = [
                ["Vue d'ensemble", () => api("/api/admin/overview")],
                ["Analytics", () => api(`/api/admin/analytics/daily?days=${encodeURIComponent(days)}`)],
                ["Utilisateurs", () => api(`/api/admin/users?${usersParams.toString()}`)],
                ["Reservations", () => api("/api/admin/reservations")],
                ["Conversations", () => api("/api/admin/conversations")],
                ["Blocages", () => api("/api/admin/security/blocks")],
                ["Rate limit", () => api("/api/admin/security/login-rate")],
                ["Flags", () => api("/api/admin/flags")],
                ["Audit", () => api("/api/admin/audit-log?limit=160")],
                ["QR plateforme", () => api("/api/settings/platform-qr")],
                ["Signalements", () => chargerRisqueEnAttente()],
                ["Moderation IA", () => api("/api/admin/ai-moderation/logs")]
            ];
            const results = await Promise.allSettled(calls.map(([, fn]) => fn()));
            const value = (i, fallback) => results[i].status === "fulfilled" ? results[i].value : fallback;
            const failed = results.map((r, i) => r.status === "rejected" ? calls[i][0] : null).filter(Boolean);
            if (failed.length) {
                showToast(`Sections indisponibles : ${failed.join(", ")}.`);
            }

            const overview = value(0, {});
            const analytics = value(1, {});
            const users = value(2, { items: [] });
            const reservations = value(3, []);
            const conversations = value(4, []);
            const blocks = value(5, []);
            const rate = value(6, {});
            const flags = value(7, []);
            const audit = value(8, []);
            const platformQrData = value(9, {});
            const risqueData = value(10, []);
            const aiLogs = value(11, []);
            state.risqueRows = Array.isArray(risqueData) ? risqueData : [];

            renderOverview(overview || {});
            renderAnalytics(analytics || {});
            renderUsers(users || { items: [] });
            renderOffers(offersData || { items: [] });
            renderReservations(Array.isArray(reservations) ? reservations : []);
            renderConversations(Array.isArray(conversations) ? conversations : []);
            renderBlocks(Array.isArray(blocks) ? blocks : [], rate || {});
            renderFlags(Array.isArray(flags) ? flags : []);
            renderAudit(Array.isArray(audit) ? audit : []);
            renderRisqueEnAttente(risqueData);
            renderAiLogs(aiLogs || []);

            if (platformQrData?.qrCode && els.platformQrPreview) {
                els.platformQrPreview.innerHTML = `<img src="${platformQrData.qrCode}" alt="QR Code ColisConnect">`;
            }
            if (!failed.length) showToast("Données admin à jour.");
        } catch (error) {
            if (error?.status === 401 || error?.status === 403) setGuardMode(true);
            showToast(error.message || "Erreur chargement admin.");
        } finally {
            state.loading = false;
            if (state.pendingReload) {
                state.pendingReload = false;
                loadAll().catch((e) => showToast(e.message || "Erreur chargement admin."));
            }
        }
    }

    async function refreshAfterAction(action, successMessage) {
        try {
            await action();
            if (successMessage) showToast(successMessage);
            await loadAll();
        } catch (error) {
            showToast(error.message || "Action impossible.");
        }
    }

    function renderAiLogs(logs) {
        if (!els.aiLogsBody) return;
        const items = Array.isArray(logs) ? logs : [];
        if (items.length === 0) {
            els.aiLogsBody.innerHTML = '<tr><td colspan="6">Aucune alerte IA récente.</td></tr>';
            els.aiBadge?.classList.add("hidden");
            return;
        }

        const highRiskCount = items.filter(l => String(l.risk_level || "").toLowerCase() === 'high' && !l.is_dismissed).length;
        if (els.aiBadge) {
            els.aiBadge.textContent = highRiskCount;
            els.aiBadge.classList.toggle("hidden", highRiskCount === 0);
        }

        els.aiLogsBody.innerHTML = items.map(log => {
            const riskLevel = String(log.risk_level || "medium").toLowerCase();
            const riskClass = riskLevel === 'high' ? 'danger' : (riskLevel === 'medium' ? 'warn' : 'ok');
            let flags = [];
            try {
                flags = Array.isArray(log.flags) ? log.flags : JSON.parse(log.flags || "[]");
            } catch {
                flags = [];
            }
            const threadLabel = log.thread_id ? `#${String(log.thread_id).slice(0, 8)}` : "-";
            // chat.js ne lit pas ?reservationId : le lien n'ouvrait pas le bon fil.
            const chatHref = log.thread_id ? `chat.html?id=${encodeURIComponent(log.thread_id)}` : "chat.html";

            return `
                <tr style="${log.is_dismissed ? 'opacity: 0.6;' : ''}">
                    <td>${fmtDate(log.created_at)}</td>
                    <td>
                        <a href="${chatHref}" class="btn ghost sm">${escapeHtml(threadLabel)}</a>
                    </td>
                    <td><span class="status-badge ${riskClass}">${escapeHtml(riskLevel.toUpperCase())}</span></td>
                    <td style="max-width: 300px; white-space: normal;">${escapeHtml(log.summary || "Alerte anti-contact")}</td>
                    <td>${flags.map(f => `<span class="user-chip" style="font-size:0.65rem; margin-right:4px;">${escapeHtml(f)}</span>`).join("")}</td>
                    <td>
                        <button class="btn ${log.is_dismissed ? 'ghost' : 'secondary'} sm" onclick='window.adminDismissAiLog(${JSON.stringify(String(log.id || ""))}, ${!log.is_dismissed})'>
                            ${log.is_dismissed ? 'Restaurer' : 'Ignorer'}
                        </button>
                    </td>
                </tr>
            `;
        }).join("");
    }

    window.adminDismissAiLog = async (id, dismissed) => {
        try {
            await api(`/api/admin/ai-moderation/logs/${id}`, {
                method: "PATCH",
                body: { is_dismissed: dismissed }
            });
            await loadAll();
        } catch (e) {
            showToast(e.message || "Erreur action IA.");
        }
    };

    const aiHistory = [];

    async function sendAiMessage() {
        const text = String(els.aiChatInput?.value || "").trim();
        if (!text || state.loadingAi) return;

        state.loadingAi = true;

        // Add user message to UI
        appendAiMessage("user", text);
        els.aiChatInput.value = "";

        // Add placeholder bubble for bot
        const loadingId = "bot-loading-" + Date.now();
        const loadingDiv = document.createElement("div");
        loadingDiv.id = loadingId;
        loadingDiv.className = "ai-chat-loading";
        loadingDiv.innerHTML = '<div class="dot-flashing"></div> Analyse en cours...';
        els.aiChatHistory.appendChild(loadingDiv);
        els.aiChatHistory.scrollTop = els.aiChatHistory.scrollHeight;

        try {
            const res = await api("/api/admin/bot/chat", {
                method: "POST",
                body: { message: text, history: aiHistory }
            });

            loadingDiv.remove();

            if (res.response) {
                appendAiMessage("bot", res.response);
                aiHistory.push({ role: "user", content: text });
                aiHistory.push({ role: "assistant", content: res.response });
                if (aiHistory.length > 20) aiHistory.shift();
            } else {
                appendAiMessage("bot", "Désolé, je ne peux pas répondre pour le moment.");
            }
        } catch (err) {
            loadingDiv.remove();
            appendAiMessage("bot", "Erreur réseau : " + err.message);
        } finally {
            state.loadingAi = false;
        }
    }

    function appendAiMessage(role, text) {
        if (!els.aiChatHistory) return;
        const msgDiv = document.createElement("div");
        msgDiv.className = `ai-message ${role}`;
        msgDiv.innerHTML = `<div class="msg-bubble">${escapeHtml(text).replace(/\n/g, "<br>")}</div>`;
        els.aiChatHistory.appendChild(msgDiv);
        els.aiChatHistory.scrollTop = els.aiChatHistory.scrollHeight;
    }

    function bindEvents() {
        els.loginBtn?.addEventListener("click", () => {
            localStorage.setItem("cc_next", "admin.html");
            window.location.href = "auth.html";
        });

        // La page approvals.html a ete supprimee : le lien menait a un 404.
        // On renvoie vers la section Utilisateurs, ou se font les approbations.
        document.getElementById("admin-approvals-open")?.addEventListener("click", () => {
            updateSection("users");
            const q = document.getElementById("admin-users-q");
            if (q) {
                q.value = "";
                state.usersQuery = "";
            }
        });

        els.logoutBtn?.addEventListener("click", async () => {
            try {
                if (window.ccSupabase?.auth) await window.ccSupabase.auth.signOut();
            } catch {
                // Continue local cleanup.
            }
            try {
                if (state.token) await api("/api/auth/logout", { method: "POST" });
            } catch {
                // Continue local cleanup.
            }
            clearSession();
            setGuardMode(true);
            window.location.href = "index.html";
        });

        els.refreshBtn?.addEventListener("click", () => loadAll().catch((e) => showToast(e.message || "Erreur.")));
        els.reloadAnalyticsBtn?.addEventListener("click", () => loadAll().catch((e) => showToast(e.message || "Erreur analytics.")));
        els.risqueRefreshBtn?.addEventListener("click", () => loadAll().catch((e) => showToast(e.message || "Erreur signalements.")));
        els.risqueSearch?.addEventListener("input", () => {
            state.risqueSearch = String(els.risqueSearch.value || "");
            peindreRisqueEnAttente();
        });
        els.risqueAttenteBody?.addEventListener("click", (event) => {
            const target = event.target instanceof Element ? event.target : event.target?.parentElement;
            if (!target) return;
            const voir = target.closest("[data-risque-voir]");
            if (voir) {
                const row = (state.risqueRows || []).find((r) => String(r.id) === voir.getAttribute("data-risque-voir"));
                if (row) ouvrirCauseRisque(row);
                return;
            }
            const confirmer = target.closest("[data-risque-confirmer]");
            if (confirmer) {
                const id = confirmer.getAttribute("data-risque-confirmer");
                if (!window.confirm("Confirmer ce signalement ? Le prénom sera publié dans la section des signalements de litiges non résolus.")) return;
                majRisqueStatut(id, "confirme", "Signalement confirmé.");
                return;
            }
            const annuler = target.closest("[data-risque-annuler]");
            if (annuler) {
                const id = annuler.getAttribute("data-risque-annuler");
                if (!window.confirm("Annuler ce signalement ? Il sera retiré de la liste en attente.")) return;
                majRisqueStatut(id, "annule", "Signalement annulé.");
                return;
            }
            const retablir = target.closest("[data-risque-retablir]");
            if (retablir) {
                const id = retablir.getAttribute("data-risque-retablir");
                if (!window.confirm("Rétablir ce signalement ? Il repassera en attente de confirmation.")) return;
                majRisqueStatut(id, "en_attente", "Signalement rétabli en attente.");
            }
        });
        els.risqueCauseClose?.addEventListener("click", fermerCauseRisque);
        els.risqueCauseModal?.addEventListener("click", (event) => {
            if (event.target === els.risqueCauseModal) fermerCauseRisque();
        });
        els.risqueAddClose?.addEventListener("click", fermerAjoutRisque);
        els.risqueAddCancel?.addEventListener("click", fermerAjoutRisque);
        els.risqueAddSubmit?.addEventListener("click", validerAjoutRisque);
        els.risqueAddModal?.addEventListener("click", (event) => {
            if (event.target === els.risqueAddModal) fermerAjoutRisque();
        });
        els.risqueAddCause?.addEventListener("input", () => {
            els.risqueAddCause.classList.remove("is-invalid");
            if (els.risqueAddErreur) els.risqueAddErreur.hidden = true;
        });
        els.risqueAddPrenom?.addEventListener("input", () => {
            els.risqueAddPrenom.classList.remove("is-invalid");
        });
        document.addEventListener("keydown", (event) => {
            if (event.key !== "Escape") return;
            if (els.risqueAddModal && !els.risqueAddModal.classList.contains("hidden")) {
                fermerAjoutRisque();
                return;
            }
            if (els.risqueCauseModal && !els.risqueCauseModal.classList.contains("hidden")) {
                fermerCauseRisque();
            }
        });
        els.aiRefreshBtn?.addEventListener("click", () => loadAll().catch((e) => showToast(e.message || "Erreur IA.")));

        els.aiChatSendBtn?.addEventListener("click", sendAiMessage);
        els.aiChatInput?.addEventListener("keypress", (e) => {
            if (e.key === "Enter") sendAiMessage();
        });

        let usersSearchTimeout;
        els.usersQ?.addEventListener("input", () => {
            clearTimeout(usersSearchTimeout);
            usersSearchTimeout = setTimeout(() => {
                state.usersQuery = String(els.usersQ?.value || "").trim();
                loadAll().catch((e) => showToast(e.message || "Erreur recherche users."));
            }, 300);
        });

        els.usersSearchBtn?.addEventListener("click", () => {
            state.usersQuery = String(els.usersQ?.value || "").trim();
            loadAll().catch((e) => showToast(e.message || "Erreur recherche users."));
        });

        els.offersSearchBtn?.addEventListener("click", () => {
            state.offersPendingOnly = false;
            state.offersQuery = String(els.offersQ?.value || "").trim();
            loadAll().catch((e) => showToast(e.message || "Erreur recherche offres."));
        });

        els.offersPendingBtn?.addEventListener("click", () => {
            state.offersPendingOnly = !state.offersPendingOnly;
            if (els.offersPendingBtn) els.offersPendingBtn.textContent = state.offersPendingOnly ? "Voir toutes" : "Verifier en attente";
            loadAll().catch((e) => showToast(e.message || "Erreur offres pending."));
        });

        els.blockCreateBtn?.addEventListener("click", () => {
            const blockType = String(els.blockType?.value || "email");
            const value = String(els.blockValue?.value || "").trim();
            const reason = String(els.blockReason?.value || "").trim();
            const durationHours = Number(els.blockDuration?.value || 24);
            if (!value || !reason) {
                showToast("Valeur et motif requis.");
                return;
            }
            refreshAfterAction(() => api("/api/admin/security/blocks", { method: "POST", body: { blockType, value, reason, durationHours } }), "Blocage enregistre.")
                .then(() => {
                    if (els.blockValue) els.blockValue.value = "";
                    if (els.blockReason) els.blockReason.value = "";
                });
        });

        els.flagCreateBtn?.addEventListener("click", () => {
            const entityType = String(els.flagEntityType?.value || "").trim();
            const entityId = Number(els.flagEntityId?.value || 0);
            const reason = String(els.flagReason?.value || "").trim();
            if (!entityType || !entityId || !reason) {
                showToast("entityType, entityId et reason sont requis.");
                return;
            }
            refreshAfterAction(() => api("/api/admin/flags", { method: "POST", body: { entityType, entityId, reason } }), "Flag cree.")
                .then(() => {
                    if (els.flagReason) els.flagReason.value = "";
                });
        });

        els.usersBody?.addEventListener("click", (event) => {
            const target = event.target;

            const userRisque = target.closest("[data-user-risque]");
            if (userRisque) {
                const id = userRisque.getAttribute("data-user-risque");
                const risques = risquesPourCible(id);
                if (risques.length) {
                    showToast(`Cette personne a déjà un risque (RISQUE ID : ${risques[0].id}).`);
                    return;
                }
                const user = (state.userRows || []).find((u) => String(u.id) === String(id));
                if (user) ouvrirAjoutRisque(user);
                return;
            }

            const verify = target.closest("[data-user-verify]");
            if (verify) {
                const id = verify.getAttribute("data-user-verify");
                const isVerified = Number(verify.getAttribute("data-target-verified")) === 1;
                const ask = isVerified
                    ? "Approuver cet utilisateur ?"
                    : "Desapprouver cet utilisateur ?";
                if (!window.confirm(ask)) return;
                refreshAfterAction(() => api(`/api/admin/users/${id}/verify`, { method: "PATCH", body: { isVerified } }), isVerified ? "Utilisateur approuve." : "Utilisateur desapprouve.");
                return;
            }

            const toggle = target.closest("[data-user-toggle]");
            if (toggle) {
                const id = toggle.getAttribute("data-user-toggle");
                const isActive = Number(toggle.getAttribute("data-target-active"));
                const ask = isActive
                    ? "Reactiver ce compte ? L'utilisateur pourra se reconnecter."
                    : "Suspendre ce compte ? Il ne pourra plus se connecter tant qu'il reste suspendu.";
                if (!window.confirm(ask)) return;
                refreshAfterAction(() => api(`/api/admin/users/${id}/status`, { method: "PATCH", body: { isActive } }), "Statut utilisateur mis a jour.");
                return;
            }

            // [SUSPENSION 16/12] Restreindre / lever : le MEME systeme que le litige.
            // Le compte reste joignable (il peut repondre) mais ne publie plus.
            const restriction = target.closest("[data-user-restriction]");
            if (restriction) {
                const id = restriction.getAttribute("data-user-restriction");
                const actif = restriction.getAttribute("data-active") === "1";
                const ask = actif
                    ? "Restreindre ce compte ? Il pourra se connecter et lire, mais plus publier ni ecrire aux membres."
                    : "Lever la suspension de ce compte ?";
                if (!window.confirm(ask)) return;
                refreshAfterAction(
                    () => api(`/api/admin/users/${id}/status`, { method: "PATCH", body: { mode: actif ? "restreindre" : "lever" } }),
                    actif ? "Compte restreint." : "Suspension levee."
                );
                return;
            }

            const role = target.closest("[data-user-role]");
            if (role) {
                const id = role.getAttribute("data-user-role");
                const nextRole = String(role.getAttribute("data-target-role") || "user");
                if (!window.confirm(`Donner le role « ${nextRole} » a cet utilisateur ?`)) return;
                refreshAfterAction(() => api(`/api/admin/users/${id}/role`, { method: "PATCH", body: { role: nextRole } }), "Role utilisateur mis a jour.");
                return;
            }

            const logout = target.closest("[data-user-logout]");
            if (logout) {
                const id = logout.getAttribute("data-user-logout");
                if (!window.confirm("Forcer la deconnexion de cet utilisateur sur tous ses appareils ?")) return;
                refreshAfterAction(() => api(`/api/admin/users/${id}/sessions`, { method: "DELETE" }), "Sessions utilisateur supprimees.");
                return;
            }

            const remove = target.closest("[data-user-delete]");
            if (remove) {
                const id = remove.getAttribute("data-user-delete");
                if (!window.confirm("Supprimer le profil de cet utilisateur ? Le compte de connexion Supabase devra etre supprime separement depuis le tableau de bord Supabase.")) return;
                refreshAfterAction(() => api(`/api/admin/users/${id}`, { method: "DELETE" }), "Profil supprime. Pensez a supprimer aussi le compte Auth dans Supabase.");
            }
        });

        els.usersBody?.addEventListener("change", async (event) => {
            const select = event.target.closest(".admin-profile-type-select");
            if (!select) return;
            const userId = select.getAttribute("data-user-id");
            const newProfileType = select.value || null;
            try {
                await api(`/api/admin/users/${userId}/profile-type`, { method: "PATCH", body: { profileType: newProfileType } });
                showToast(`Type de profil mis à jour : ${newProfileType || "Aucun"}`);
            } catch (err) {
                showToast(err.message || "Erreur mise à jour du type de profil.");
            }
        });

        els.offersBody?.addEventListener("click", (event) => {
            const target = event.target;


            const verify = target.closest("[data-offer-verify]");
            if (verify) {
                const id = String(verify.getAttribute("data-offer-verify") || "");
                refreshAfterAction(() => api(`/api/admin/offers/${id}/verify`, { method: "PATCH" }), "Offre verifiee.");
                return;
            }

            const status = target.closest("[data-offer-status]");
            if (status) {
                const id = String(status.getAttribute("data-offer-status") || "");
                const targetStatus = String(status.getAttribute("data-target-status") || "active");
                const label = targetStatus === "canceled" ? "annuler cette offre" : (targetStatus === "hidden" ? "cacher cette offre" : "activer cette offre");
                if (!window.confirm(`Voulez-vous vraiment ${label} ?`)) return;
                refreshAfterAction(() => api(`/api/admin/offers/${id}/status`, { method: "PATCH", body: { status: targetStatus } }), "Statut offre mis a jour.");
                return;
            }

            const remove = target.closest("[data-offer-delete]");
            if (remove) {
                const id = String(remove.getAttribute("data-offer-delete") || "");
                if (!window.confirm("Supprimer cette offre ?")) return;
                refreshAfterAction(() => api(`/api/admin/offers/${id}`, { method: "DELETE" }), "Offre supprimee.");
            }
        });

        els.reservationsBody?.addEventListener("click", (event) => {
            const target = event.target;


            const forceStatus = target.closest("[data-res-force-status]");
            if (forceStatus) {
                const id = String(forceStatus.getAttribute("data-res-force-status") || "");
                const targetStatus = String(window.prompt("Nouveau statut (pending|accepted|refused|canceled|in_transit|delivered|agreed):", "pending") || "").trim();
                if (!targetStatus) return;
                const reason = String(window.prompt("Motif admin:", "Mise a jour admin") || "").trim() || "Mise a jour admin";
                refreshAfterAction(() => api(`/api/admin/reservations/${id}/status`, { method: "PATCH", body: { status: targetStatus, reason } }), "Reservation mise a jour.");
                return;
            }

            const chatSuspend = target.closest("[data-res-chat-suspend]");
            if (chatSuspend) {
                const id = String(chatSuspend.getAttribute("data-res-chat-suspend") || "");
                const reason = String(window.prompt("Raison suspension chat:", "verification admin en cours") || "").trim() || "verification admin en cours";
                refreshAfterAction(() => api(`/api/admin/reservations/${id}/chat/suspend`, { method: "PATCH", body: { reason } }), "Chat suspendu.");
                return;
            }

            const chatResume = target.closest("[data-res-chat-resume]");
            if (chatResume) {
                const id = String(chatResume.getAttribute("data-res-chat-resume") || "");
                refreshAfterAction(() => api(`/api/admin/reservations/${id}/chat/resume`, { method: "PATCH" }), "Chat reactive.");
                return;
            }

            const chatDelete = target.closest("[data-res-chat-delete]");
            if (chatDelete) {
                const id = String(chatDelete.getAttribute("data-res-chat-delete") || "");
                if (!window.confirm("Supprimer le chat de cette reservation ?")) return;
                refreshAfterAction(() => api(`/api/admin/reservations/${id}/chat`, { method: "DELETE" }), "Chat supprime.");
                return;
            }

            const agreement = target.closest("[data-res-agreement-suspend]");
            if (agreement) {
                const id = String(agreement.getAttribute("data-res-agreement-suspend") || "");
                refreshAfterAction(() => api(`/api/admin/reservations/${id}/agreement/suspend`, { method: "PATCH" }), "Accord suspendu.");
            }
        });

        els.conversationsBody?.addEventListener("click", (event) => {
            const target = event.target;


            const suspend = target.closest("[data-thread-suspend]");
            if (suspend) {
                const id = String(suspend.getAttribute("data-thread-suspend") || "");
                const reason = String(window.prompt("Raison suspension:", "verification admin en cours") || "").trim() || "verification admin en cours";
                refreshAfterAction(() => api(`/api/admin/conversations/${encodeURIComponent(id)}/suspend`, { method: "PATCH", body: { reason } }), "Conversation suspendue.");
                return;
            }

            const resume = target.closest("[data-thread-resume]");
            if (resume) {
                const id = String(resume.getAttribute("data-thread-resume") || "");
                refreshAfterAction(() => api(`/api/admin/conversations/${encodeURIComponent(id)}/resume`, { method: "PATCH" }), "Conversation reactivee.");
                return;
            }

            const remove = target.closest("[data-thread-delete]");
            if (remove) {
                const id = String(remove.getAttribute("data-thread-delete") || "");
                if (!window.confirm("Supprimer cette conversation ?")) return;
                refreshAfterAction(() => api(`/api/admin/conversations/${encodeURIComponent(id)}`, { method: "DELETE" }), "Conversation supprimee.");
            }
        });

        els.blocksBody?.addEventListener("click", (event) => {
            const target = event.target;

            const remove = target.closest("[data-block-delete]");
            if (!remove) return;
            const id = String(remove.getAttribute("data-block-delete") || "");
            refreshAfterAction(() => api(`/api/admin/security/blocks/${id}`, { method: "DELETE" }), "Blocage retire.");
        });

        els.flagsBody?.addEventListener("click", (event) => {
            const target = event.target;

            const resolve = target.closest("[data-flag-resolve]");
            if (!resolve) return;
            const id = String(resolve.getAttribute("data-flag-resolve") || "");
            refreshAfterAction(() => api(`/api/admin/flags/${id}/resolve`, { method: "PATCH" }), "Flag resolu.");
        });

        els.platformQrInput?.addEventListener("change", (event) => {
            const file = event.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (e) => {
                if (els.platformQrPreview) {
                    els.platformQrPreview.innerHTML = `<img src="${e.target.result}" alt="Preview">`;
                }
                if (els.platformQrSaveBtn) els.platformQrSaveBtn.disabled = false;
            };
            reader.readAsDataURL(file);
        });

        els.platformQrSaveBtn?.addEventListener("click", async () => {
            const img = els.platformQrPreview?.querySelector("img");
            if (!img || !img.src.startsWith("data:image/")) {
                showToast("Veuillez choisir une image valide.");
                return;
            }
            try {
                els.platformQrSaveBtn.disabled = true;
                await api("/api/admin/settings/platform-qr", { method: "POST", body: { qrCode: img.src } });
                showToast("QR code plateforme mis à jour.");
            } catch (error) {
                showToast(error.message || "Erreur mise à jour QR code.");
                els.platformQrSaveBtn.disabled = false;
            }
        });

        // Mobile Drawer Logic
        const menuToggle = document.getElementById("admin-menu-toggle");
        const sidebar = document.querySelector(".admin-sidebar");

        // Create overlay if not present
        let overlay = document.querySelector(".admin-overlay");
        if (!overlay) {
            overlay = document.createElement("div");
            overlay.className = "admin-overlay";
            document.body.appendChild(overlay);
        }

        const closeDrawer = () => {
            sidebar?.classList.remove("sidebar-open");
            overlay?.classList.remove("active");
        };

        menuToggle?.addEventListener("click", () => {
            sidebar?.classList.toggle("sidebar-open");
            overlay?.classList.toggle("active");
        });

        overlay?.addEventListener("click", closeDrawer);

        // Sidebar Links
        document.querySelectorAll(".side-link").forEach(link => {
            link.addEventListener("click", () => {
                const section = link.dataset.section;
                if (section) updateSection(section);
                closeDrawer(); // Close drawer on link click for mobile
            });
        });
    }

    async function bootstrap() {
        bindEvents();
        await restoreSession();
        const isAdmin = Boolean(state.user && String(state.user.role || "").toLowerCase() === "admin");
        if (!isAdmin) {
            setGuardMode(true);
            return;
        }
        await loadAll();
    }

    bootstrap().catch((error) => {
        showToast(error.message || "Initialisation admin impossible.");
    });
})();
