import { loadDemoStore, saveDemoStore } from "./demoSeedData.js";
import { getDemoSession } from "../utils/auth.js";

const ok = (data, config, message = "Success", extra = {}) => ({
    data: { success: true, message, data, ...extra },
    status: 200,
    statusText: "OK",
    headers: { "content-type": "application/json" },
    config
});

const rawResponse = (data, config, contentType = "text/csv") => ({
    data,
    status: 200,
    statusText: "OK",
    headers: { "content-type": contentType },
    config
});

const paged = (items, params, config, message = "Success") => {
    const pageNumber = Math.max(1, Number(params.pageNumber || params.PageNumber || 1));
    const pageSize = Math.max(1, Number(params.pageSize || params.PageSize || 10));
    const totalRecords = items.length;
    const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
    const slice = items.slice((pageNumber - 1) * pageSize, pageNumber * pageSize);

    return {
        data: {
            success: true,
            message,
            data: slice,
            pageNumber,
            pageSize,
            totalRecords,
            totalPages
        },
        status: 200,
        statusText: "OK",
        headers: { "content-type": "application/json" },
        config
    };
};

const fail = (status, message, config) => {
    const err = new Error(message);
    err.config = config;
    err.isAxiosError = true;
    err.response = {
        status,
        statusText: status === 403 ? "Forbidden" : status === 404 ? "Not Found" : "Bad Request",
        headers: { "content-type": "application/json" },
        data: { success: false, message }
    };
    return Promise.reject(err);
};

const parseBody = (data) => {
    if (!data) return {};
    if (data instanceof FormData) {
        const obj = {};
        data.forEach((v, k) => {
            obj[k] = v;
        });
        return obj;
    }
    if (typeof data === "string") {
        try {
            return JSON.parse(data);
        } catch {
            return {};
        }
    }
    return data;
};

const toCsvBlob = (rows) => {
    if (!rows.length) {
        return new Blob(["No records available\n"], { type: "text/csv;charset=utf-8;" });
    }
    const headers = Object.keys(rows[0]);
    const lines = [
        headers.join(","),
        ...rows.map((r) =>
            headers
                .map((h) => `"${String(r[h] ?? "").replace(/"/g, '""')}"`)
                .join(",")
        )
    ];
    return new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
};

const getEffectivePermissions = (store, roleId, userId) => {
    const baseIds = new Set(
        store.rolePermissions
            .filter((rp) => rp.roleId === roleId)
            .map((rp) => rp.permissionId)
    );
    store.userPermissions
        .filter((up) => up.userId === userId && !up.isRevoked)
        .forEach((up) => baseIds.add(up.permissionId));
    return store.permissions.filter((p) => p.isActive && baseIds.has(p.id));
};

const hasPerm = (store, session, permKey) => {
    if (session.role === "ADMIN" || session.roleId === 1) return true;
    const perms = getEffectivePermissions(store, session.roleId, session.userId);
    return perms.some((p) => p.key.toUpperCase() === permKey.toUpperCase());
};

const getAccessibleMenus = (store, roleId, userId) => {
    const menuIds = new Set(
        store.roleMenus.filter((rm) => rm.roleId === roleId).map((rm) => rm.menuId)
    );
    store.userMenus
        .filter((um) => um.userId === userId)
        .forEach((um) => menuIds.add(um.menuId));
    return store.menus
        .filter((m) => m.isActive && menuIds.has(m.id))
        .sort((a, b) => a.displayOrder - b.displayOrder);
};

const filterAppsByRole = (apps, session) => {
    if (session.role === "ADMIN" || session.role === "MANAGER") return apps;
    if (session.role === "OFFICER") {
        return apps.filter((a) => a.assignedToUserId === session.userId);
    }
    return apps.filter((a) => a.applicantUserId === session.userId);
};

const filterLoansByRole = (loans, session) => {
    if (session.role === "ADMIN" || session.role === "MANAGER") return loans;
    if (session.role === "OFFICER") {
        return loans.filter((l) => l.assignedToUserId === session.userId);
    }
    return loans.filter((l) => l.borrowerId === session.userId);
};

const filterRepaymentsByRole = (repayments, loans, session) => {
    const visibleLoanIds = new Set(filterLoansByRole(loans, session).map((l) => l.id));
    if (session.role === "CUSTOMER") {
        return repayments.filter((r) => r.payerUserId === session.userId || visibleLoanIds.has(r.loanId));
    }
    return repayments.filter((r) => visibleLoanIds.has(r.loanId));
};

const nextId = (store) => {
    const id = store.nextId || 1000;
    store.nextId = id + 1;
    return id;
};

const searchFilter = (items, query, fields) => {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) =>
        fields.some((f) => String(item[f] ?? "").toLowerCase().includes(q))
    );
};

const buildDemoAIReply = (question, store, session) => {
    const q = String(question || "").toLowerCase();
    const myLoans = filterLoansByRole(store.loans, session);
    const myApps = filterAppsByRole(store.applications, session);

    if (q.includes("active loan") || q.includes("my loan")) {
        if (!myLoans.length) {
            return "**Demo Preview:** You currently have no active demo loans assigned to this account.\n\n> *Live RAG AI answers using SQL Server require real authentication.*";
        }
        const lines = myLoans.map(
            (l) => `- **${l.loanNumber}** (${l.loanTypeName}) — Outstanding: **PKR ${Number(l.outstandingBalance).toLocaleString()}** | EMI: PKR ${Number(l.monthlyInstallment).toLocaleString()}`
        );
        return `**Demo Preview — Accessible Loans (${session.role}):**\n\n${lines.join("\n")}\n\n> *This preview reads local demo data only. Sign in with real credentials to use live RAG + Groq AI.*`;
    }

    if (q.includes("application") || q.includes("process")) {
        return (
            "**Demo Preview — Loan Application Process:**\n\n" +
            "1. Submit an application with desired loan product, amount, and term.\n" +
            "2. Upload required documents (CNIC, salary slips / bank statements).\n" +
            "3. Add and verify guarantor details (when required by the loan product).\n" +
            "4. Head Manager assigns a Loan Officer for review.\n" +
            "5. After approval, the loan is disbursed and an amortization schedule is generated.\n\n" +
            `You currently have **${myApps.length}** visible demo application(s) in your **${session.role}** workspace.\n\n` +
            "> *Live RAG document search requires real authentication.*"
        );
    }

    if (q.includes("miss") || q.includes("late") || q.includes("penalt") || q.includes("grace")) {
        const policy = store.latePaymentPolicies[0];
        return (
            `**Demo Preview — Late Payment Policy (${policy?.policyName || "Default"}):**\n\n` +
            `- **Grace Period:** ${policy?.gracePeriodDays ?? 7} calendar days after the due date.\n` +
            `- **Initial Penalty:** ${policy?.initialPenaltyPercentage ?? 2}% once per overdue installment.\n` +
            `- **Monthly Penalty:** ${policy?.monthlyPenaltyPercentage ?? 0.5}% per additional overdue month.\n\n` +
            "> *Live RAG vector retrieval requires real authentication.*"
        );
    }

    if (q.includes("repayment") || q.includes("policy")) {
        return (
            "**Demo Preview — Repayment Policy:**\n\n" +
            "- Installments are due monthly on the scheduled due date.\n" +
            "- Payments are allocated **interest-first**, then principal.\n" +
            "- Partial payments update the installment balance once verified by Admin/Head Manager.\n" +
            "- Loans automatically close once the outstanding balance reaches PKR 0.\n\n" +
            "> *Live AI Chat with Groq + Qdrant RAG requires real authentication.*"
        );
    }

    return (
        "**Demo Preview Notice:** Live RAG AI Chat (Qdrant vector database + Groq LLM + SQL Server tool-calling) is disabled in Demo Mode so no demo user IDs or conversations are sent to the backend.\n\n" +
        `You are currently exploring as **${session.fullName} (${session.role})** with local sample data (**${myApps.length}** visible applications, **${myLoans.length}** visible loans).\n\n` +
        "Try asking:\n- *Show me my active loans.*\n- *What is the loan repayment policy?*\n- *Explain the loan application process.*\n- *What happens if I miss a repayment?*"
    );
};

const computeMonthlyInstallment = (principal, annualRatePct, months) => {
    const r = Number(annualRatePct) / 100 / 12;
    const n = Number(months);
    if (!n || n <= 0) return 0;
    if (r === 0) return principal / n;
    return (principal * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
};

const generateScheduleForLoan = (store, loan, firstDueDateIso) => {
    const existing = store.schedules.filter((s) => s.loanId === loan.id);
    if (existing.length) return existing;

    const r = Number(loan.interestRate) / 100 / 12;
    let remainingPrincipal = Number(loan.principalAmount);
    const emi = Number(loan.monthlyInstallment);
    const baseDate = firstDueDateIso ? new Date(firstDueDateIso) : new Date();
    const created = [];

    for (let i = 1; i <= loan.termMonths; i++) {
        const due = new Date(baseDate);
        due.setMonth(due.getMonth() + (i - 1));
        const interest = Math.round(remainingPrincipal * r * 100) / 100;
        let principalPart = Math.round((emi - interest) * 100) / 100;
        if (i === loan.termMonths) {
            principalPart = Math.round(remainingPrincipal * 100) / 100;
        }
        const totalDue = Math.round((principalPart + interest) * 100) / 100;
        remainingPrincipal = Math.max(0, remainingPrincipal - principalPart);

        const row = {
            id: nextId(store),
            loanId: loan.id,
            loanNumber: loan.loanNumber,
            installmentNumber: i,
            dueDate: due.toISOString(),
            principalAmount: principalPart,
            interestAmount: interest,
            totalDue,
            paidAmount: 0,
            remainingAmount: totalDue,
            remainingDue: totalDue,
            statusId: 19,
            statusKey: "SCHEDULE_PENDING",
            statusName: "Pending"
        };
        store.schedules.push(row);
        created.push(row);
    }

    return created;
};

export async function handleDemoRequest(config) {
    // Small simulated delay for realistic loading UX
    await new Promise((resolve) => setTimeout(resolve, 60));

    const method = (config.method || "get").toLowerCase();
    const rawUrl = config.url || "";
    const [pathPart, inlineQuery = ""] = rawUrl.split("?");
    const path = "/" + pathPart.replace(/^\/+/, "").replace(/\/+$/, "");
    const lowerPath = path.toLowerCase();

    const params = { ...(config.params || {}) };
    if (inlineQuery) {
        new URLSearchParams(inlineQuery).forEach((v, k) => {
            params[k] = v;
        });
    }

    const body = parseBody(config.data);
    const session = getDemoSession();

    // Never allow demo mode to hit real auth endpoints
    if (lowerPath === "/auth/login" || lowerPath === "/auth/register") {
        return fail(403, "Demo Mode cannot perform real backend authentication. Please log out first to sign in with real credentials.", config);
    }

    // Public loan types endpoint allowed even before login
    const store = loadDemoStore();

    if (method === "get" && lowerPath === "/loantypes/active") {
        return ok(store.loanTypes.filter((lt) => lt.isActive), config);
    }

    if (!session) {
        return fail(401, "Demo session is not active.", config);
    }

    const persist = () => saveDemoStore(store);

    // ==================== DASHBOARD ====================
    if (method === "get" && lowerPath === "/dashboard/summary") {
        const visibleApps = filterAppsByRole(store.applications, session);
        const visibleLoans = filterLoansByRole(store.loans, session);
        const visibleReps = filterRepaymentsByRole(store.repayments, store.loans, session);

        const totalDisbursed = visibleLoans.reduce((s, l) => s + Number(l.principalAmount || 0), 0);
        const totalOutstanding = visibleLoans.reduce((s, l) => s + Number(l.outstandingBalance || 0), 0);
        const verifiedReps = visibleReps.filter((r) => r.statusKey === "REPAYMENT_COMPLETED");
        const totalCollected = verifiedReps.reduce((s, r) => s + Number(r.amount || 0), 0);

        const officerWorkload =
            session.role === "ADMIN" || session.role === "MANAGER"
                ? store.users
                    .filter((u) => u.roleKey === "OFFICER")
                    .map((officer) => {
                        const assigned = store.applications.filter((a) => a.assignedToUserId === officer.id);
                        return {
                            officerId: officer.id,
                            officerName: officer.fullName,
                            assignedCount: assigned.length,
                            underReviewCount: assigned.filter((a) => a.statusKey === "APPLICATION_UNDER_REVIEW").length,
                            approvedCount: assigned.filter((a) => a.statusKey === "APPLICATION_APPROVED").length,
                            rejectedCount: assigned.filter((a) => a.statusKey === "APPLICATION_REJECTED").length
                        };
                    })
                : [];

        return ok(
            {
                roleKey: session.role,
                totalUsers: session.role === "ADMIN" ? store.users.length : 0,
                totalCustomers: session.role === "ADMIN" ? store.users.filter((u) => u.roleKey === "CUSTOMER").length : 0,
                totalApplications: visibleApps.length,
                pendingApplications: visibleApps.filter((a) =>
                    ["APPLICATION_SUBMITTED", "APPLICATION_UNDER_REVIEW", "APPLICATION_DOCUMENTS_REQUIRED"].includes(a.statusKey)
                ).length,
                applicationsUnderReview: visibleApps.filter((a) => a.statusKey === "APPLICATION_UNDER_REVIEW").length,
                applicationsAwaitingDocuments: visibleApps.filter((a) => a.statusKey === "APPLICATION_DOCUMENTS_REQUIRED").length,
                approvedApplications: visibleApps.filter((a) => a.statusKey === "APPLICATION_APPROVED").length,
                rejectedApplications: visibleApps.filter((a) => a.statusKey === "APPLICATION_REJECTED").length,
                totalLoans: visibleLoans.length,
                activeLoans: visibleLoans.filter((l) => l.statusKey === "LOAN_ACTIVE").length,
                closedLoans: visibleLoans.filter((l) => l.statusKey === "LOAN_CLOSED").length,
                totalDisbursedAmount: totalDisbursed,
                totalOutstandingAmount: totalOutstanding,
                totalCollectedRepayments: totalCollected,
                totalRepayments: verifiedReps.length,
                pendingRepayments: visibleReps.filter((r) => r.statusKey === "REPAYMENT_PENDING").length,
                officerWorkload
            },
            config
        );
    }

    // ==================== ROLES ====================
    if (lowerPath === "/roles/my-role" && method === "get") {
        const role = store.roles.find((r) => r.id === session.roleId) || store.roles[0];
        return ok(role, config);
    }
    if (lowerPath === "/roles" && method === "get") {
        if (!hasPerm(store, session, "ROLE_VIEW")) return fail(403, "Forbidden in Demo Mode for role " + session.role, config);
        const list = searchFilter(store.roles, params.search, ["name", "key", "description"]);
        return paged(list, params, config);
    }
    if (/^\/roles\/\d+$/.test(lowerPath)) {
        const id = Number(lowerPath.split("/")[2]);
        const role = store.roles.find((r) => r.id === id);
        if (method === "get") return role ? ok(role, config) : fail(404, "Role not found.", config);
        if (!hasPerm(store, session, method === "delete" ? "ROLE_DELETE" : "ROLE_MANAGE")) return fail(403, "Admin access required.", config);
        if (!role) return fail(404, "Role not found.", config);
        if (method === "put") {
            Object.assign(role, body);
            persist();
            return ok(role, config, "Role updated (demo local change).");
        }
        if (method === "delete") {
            store.roles = store.roles.filter((r) => r.id !== id);
            persist();
            return ok(true, config, "Role deleted (demo local change).");
        }
    }
    if (lowerPath === "/roles" && method === "post") {
        if (!hasPerm(store, session, "ROLE_MANAGE")) return fail(403, "Admin access required.", config);
        const created = { id: nextId(store), isActive: true, createdAt: new Date().toISOString(), ...body };
        store.roles.push(created);
        persist();
        return ok(created, config, "Role created (demo local change).");
    }

    // ==================== USERS ====================
    if (lowerPath === "/users/me" && method === "get") {
        const u = store.users.find((x) => x.id === session.userId) || {
            id: session.userId,
            fullName: session.fullName,
            email: session.email,
            roleId: session.roleId,
            roleName: store.roles.find((r) => r.id === session.roleId)?.name || session.role
        };
        return ok(u, config);
    }
    if (lowerPath === "/users" && method === "get") {
        if (!hasPerm(store, session, "USER_VIEW")) return fail(403, "You do not have permission to view users.", config);
        const list = searchFilter(store.users, params.search, ["fullName", "email", "roleName"]);
        return paged(list, params, config);
    }
    if (/^\/users\/\d+$/.test(lowerPath)) {
        const id = Number(lowerPath.split("/")[2]);
        const user = store.users.find((u) => u.id === id);
        if (method === "get") {
            if (id !== session.userId && !hasPerm(store, session, "USER_VIEW")) return fail(403, "Forbidden.", config);
            return user ? ok(user, config) : fail(404, "User not found.", config);
        }
        if (method === "post" || method === "put") {
            if (!hasPerm(store, session, "USER_UPDATE")) return fail(403, "Admin access required.", config);
            if (!user) return fail(404, "User not found.", config);
            Object.assign(user, body);
            if (body.roleId) {
                const r = store.roles.find((x) => x.id === Number(body.roleId));
                user.roleId = Number(body.roleId);
                user.roleName = r?.name || user.roleName;
                user.roleKey = r?.key || user.roleKey;
            }
            persist();
            return ok(user, config, "User updated (demo local change).");
        }
        if (method === "delete") {
            if (!hasPerm(store, session, "USER_DELETE")) return fail(403, "Admin access required.", config);
            store.users = store.users.filter((u) => u.id !== id);
            persist();
            return ok(true, config, "User deleted (demo local change).");
        }
    }
    if (lowerPath === "/users" && method === "post") {
        if (!hasPerm(store, session, "USER_CREATE")) return fail(403, "Admin access required.", config);
        const r = store.roles.find((x) => x.id === Number(body.roleId)) || store.roles[3];
        const created = {
            id: nextId(store),
            fullName: body.fullName || "New Demo User",
            email: body.email || `user${store.nextId}@lms.demo`,
            phoneNumber: body.phoneNumber || "",
            roleId: r.id,
            roleName: r.name,
            roleKey: r.key,
            isActive: true,
            createdAt: new Date().toISOString()
        };
        store.users.push(created);
        persist();
        return ok(created, config, "User created (demo local change).");
    }

    // ==================== PERMISSIONS ====================
    const userPermMatch = lowerPath.match(/^\/permissions\/user\/(\d+)$/);
    if (userPermMatch && method === "get") {
        const targetId = Number(userPermMatch[1]);
        const targetUser = store.users.find((u) => u.id === targetId);
        const targetRoleId = targetUser ? targetUser.roleId : session.roleId;
        return ok(getEffectivePermissions(store, targetRoleId, targetId), config);
    }
    if (lowerPath === "/permissions" && method === "get") {
        if (!hasPerm(store, session, "PERMISSION_VIEW")) return fail(403, "Admin access required.", config);
        return paged(searchFilter(store.permissions, params.search, ["key", "name", "description"]), params, config);
    }
    if (lowerPath === "/permissions" && method === "post") {
        if (!hasPerm(store, session, "PERMISSION_MANAGE")) return fail(403, "Admin access required.", config);
        const created = { id: nextId(store), isActive: true, ...body };
        store.permissions.push(created);
        persist();
        return ok(created, config, "Permission created (demo local change).");
    }
    if (/^\/permissions\/\d+$/.test(lowerPath)) {
        const id = Number(lowerPath.split("/")[2]);
        const perm = store.permissions.find((p) => p.id === id);
        if (method === "get") return perm ? ok(perm, config) : fail(404, "Permission not found.", config);
        if (!hasPerm(store, session, "PERMISSION_MANAGE")) return fail(403, "Admin access required.", config);
        if (method === "post" || method === "put") {
            if (perm) Object.assign(perm, body);
            persist();
            return ok(perm, config, "Permission updated (demo local change).");
        }
        if (method === "delete") {
            store.permissions = store.permissions.filter((p) => p.id !== id);
            persist();
            return ok(true, config, "Permission deleted (demo local change).");
        }
    }

    // ==================== ROLE PERMISSIONS ====================
    if (lowerPath === "/rolepermissions" && method === "get") {
        if (!hasPerm(store, session, "ROLE_PERMISSION_VIEW")) return fail(403, "Admin access required.", config);
        return paged(store.rolePermissions, params, config);
    }
    if (/^\/rolepermissions\/role\/\d+$/.test(lowerPath) && method === "get") {
        const roleId = Number(lowerPath.split("/")[3]);
        return ok(store.rolePermissions.filter((rp) => rp.roleId === roleId), config);
    }
    if (lowerPath === "/rolepermissions" && method === "post") {
        if (!hasPerm(store, session, "PERMISSION_MANAGE")) return fail(403, "Admin access required.", config);
        const role = store.roles.find((r) => r.id === Number(body.roleId));
        const perm = store.permissions.find((p) => p.id === Number(body.permissionId));
        const item = {
            id: nextId(store),
            roleId: Number(body.roleId),
            permissionId: Number(body.permissionId),
            roleName: role?.name || "",
            permissionKey: perm?.key || "",
            permissionName: perm?.name || ""
        };
        store.rolePermissions.push(item);
        persist();
        return ok(item, config, "Role permission assigned (demo local change).");
    }
    if (/^\/rolepermissions\/\d+$/.test(lowerPath) && method === "delete") {
        if (!hasPerm(store, session, "PERMISSION_MANAGE")) return fail(403, "Admin access required.", config);
        const id = Number(lowerPath.split("/")[2]);
        store.rolePermissions = store.rolePermissions.filter((rp) => rp.id !== id);
        persist();
        return ok(true, config, "Role permission removed (demo local change).");
    }

    // ==================== USER PERMISSIONS ====================
    if (lowerPath === "/userpermissions" && method === "get") {
        if (!hasPerm(store, session, "USER_PERMISSION_VIEW")) return fail(403, "Admin access required.", config);
        return paged(store.userPermissions, params, config);
    }
    if (/^\/userpermissions\/user\/\d+$/.test(lowerPath) && method === "get") {
        const userId = Number(lowerPath.split("/")[3]);
        return paged(store.userPermissions.filter((up) => up.userId === userId), params, config);
    }
    if (lowerPath === "/userpermissions" && method === "post") {
        if (!hasPerm(store, session, "PERMISSION_MANAGE")) return fail(403, "Admin access required.", config);
        const u = store.users.find((x) => x.id === Number(body.userId));
        const p = store.permissions.find((x) => x.id === Number(body.permissionId));
        const item = {
            id: nextId(store),
            userId: Number(body.userId),
            permissionId: Number(body.permissionId),
            userName: u?.fullName || "",
            permissionKey: p?.key || "",
            permissionName: p?.name || "",
            isRevoked: false
        };
        store.userPermissions.push(item);
        persist();
        return ok(item, config, "User permission assigned (demo local change).");
    }
    if (/^\/userpermissions\/\d+\/revoke$/.test(lowerPath) && method === "post") {
        if (!hasPerm(store, session, "PERMISSION_MANAGE")) return fail(403, "Admin access required.", config);
        const id = Number(lowerPath.split("/")[2]);
        const up = store.userPermissions.find((x) => x.id === id);
        if (up) up.isRevoked = true;
        persist();
        return ok(up, config, "User permission revoked (demo local change).");
    }

    // ==================== MENUS ====================
    const userMenuMatch = lowerPath.match(/^\/menus\/user\/(\d+)$/);
    if (userMenuMatch && method === "get") {
        const targetId = Number(userMenuMatch[1]);
        const targetUser = store.users.find((u) => u.id === targetId);
        const targetRoleId = targetUser ? targetUser.roleId : session.roleId;
        return ok(getAccessibleMenus(store, targetRoleId, targetId), config);
    }
    if (lowerPath === "/menus" && method === "get") {
        if (!hasPerm(store, session, "MENU_VIEW")) return fail(403, "Admin access required.", config);
        return paged(searchFilter(store.menus, params.search, ["name", "key", "route"]), params, config);
    }
    if (lowerPath === "/menus" && method === "post") {
        if (!hasPerm(store, session, "MENU_MANAGE")) return fail(403, "Admin access required.", config);
        const item = { id: nextId(store), isActive: true, displayOrder: store.menus.length + 1, ...body };
        store.menus.push(item);
        persist();
        return ok(item, config, "Menu created (demo local change).");
    }
    if (/^\/menus\/\d+$/.test(lowerPath)) {
        const id = Number(lowerPath.split("/")[2]);
        const m = store.menus.find((x) => x.id === id);
        if (method === "get") return m ? ok(m, config) : fail(404, "Menu not found.", config);
        if (!hasPerm(store, session, "MENU_MANAGE")) return fail(403, "Admin access required.", config);
        if (method === "post" || method === "put") {
            if (m) Object.assign(m, body);
            persist();
            return ok(m, config, "Menu updated (demo local change).");
        }
        if (method === "delete") {
            store.menus = store.menus.filter((x) => x.id !== id);
            persist();
            return ok(true, config, "Menu deleted (demo local change).");
        }
    }

    // ==================== ROLE MENUS & USER MENUS ====================
    if (lowerPath === "/rolemenus" && method === "get") {
        if (!hasPerm(store, session, "ROLE_MENU_VIEW")) return fail(403, "Admin access required.", config);
        return paged(store.roleMenus, params, config);
    }
    if (/^\/rolemenus\/role\/\d+$/.test(lowerPath) && method === "get") {
        const roleId = Number(lowerPath.split("/")[3]);
        return ok(store.roleMenus.filter((rm) => rm.roleId === roleId), config);
    }
    if (lowerPath === "/rolemenus" && method === "post") {
        if (!hasPerm(store, session, "MENU_MANAGE")) return fail(403, "Admin access required.", config);
        const r = store.roles.find((x) => x.id === Number(body.roleId));
        const m = store.menus.find((x) => x.id === Number(body.menuId));
        const item = { id: nextId(store), roleId: Number(body.roleId), menuId: Number(body.menuId), roleName: r?.name || "", menuName: m?.name || "", menuKey: m?.key || "" };
        store.roleMenus.push(item);
        persist();
        return ok(item, config, "Role menu assigned (demo local change).");
    }
    if (/^\/rolemenus\/\d+$/.test(lowerPath) && method === "delete") {
        if (!hasPerm(store, session, "MENU_MANAGE")) return fail(403, "Admin access required.", config);
        const id = Number(lowerPath.split("/")[2]);
        store.roleMenus = store.roleMenus.filter((rm) => rm.id !== id);
        persist();
        return ok(true, config, "Role menu removed (demo local change).");
    }
    if (lowerPath === "/usermenus" && method === "get") {
        if (!hasPerm(store, session, "USER_MENU_VIEW")) return fail(403, "Admin access required.", config);
        return paged(store.userMenus, params, config);
    }
    if (/^\/usermenus\/user\/\d+$/.test(lowerPath) && method === "get") {
        const userId = Number(lowerPath.split("/")[3]);
        return paged(store.userMenus.filter((um) => um.userId === userId), params, config);
    }
    if (lowerPath === "/usermenus" && method === "post") {
        if (!hasPerm(store, session, "MENU_MANAGE")) return fail(403, "Admin access required.", config);
        const u = store.users.find((x) => x.id === Number(body.userId));
        const m = store.menus.find((x) => x.id === Number(body.menuId));
        const item = { id: nextId(store), userId: Number(body.userId), menuId: Number(body.menuId), userName: u?.fullName || "", menuName: m?.name || "" };
        store.userMenus.push(item);
        persist();
        return ok(item, config, "User menu assigned (demo local change).");
    }
    if (/^\/usermenus\/\d+$/.test(lowerPath) && method === "delete") {
        if (!hasPerm(store, session, "MENU_MANAGE")) return fail(403, "Admin access required.", config);
        const id = Number(lowerPath.split("/")[2]);
        store.userMenus = store.userMenus.filter((um) => um.id !== id);
        persist();
        return ok(true, config, "User menu removed (demo local change).");
    }

    // ==================== STATUSES ====================
    if (lowerPath === "/statuses" && method === "get") {
        let list = store.statuses;
        if (params.category) {
            list = list.filter((s) => s.category.toLowerCase() === String(params.category).toLowerCase());
        }
        return paged(searchFilter(list, params.search, ["name", "key", "category"]), params, config);
    }
    if (lowerPath === "/statuses" && method === "post") {
        if (!hasPerm(store, session, "STATUS_MANAGE")) return fail(403, "Admin access required.", config);
        const item = { id: nextId(store), isActive: true, ...body };
        store.statuses.push(item);
        persist();
        return ok(item, config, "Status created (demo local change).");
    }
    if (/^\/statuses\/\d+\/status$/.test(lowerPath) && method === "post") {
        if (!hasPerm(store, session, "STATUS_MANAGE")) return fail(403, "Admin access required.", config);
        const id = Number(lowerPath.split("/")[2]);
        const st = store.statuses.find((x) => x.id === id);
        if (st) st.isActive = Boolean(body.isActive ?? !st.isActive);
        persist();
        return ok(st, config, "Status updated (demo local change).");
    }
    if (/^\/statuses\/\d+$/.test(lowerPath)) {
        const id = Number(lowerPath.split("/")[2]);
        const st = store.statuses.find((x) => x.id === id);
        if (method === "get") return st ? ok(st, config) : fail(404, "Status not found.", config);
        if (!hasPerm(store, session, "STATUS_MANAGE")) return fail(403, "Admin access required.", config);
        if (method === "post" || method === "put") {
            if (st) Object.assign(st, body);
            persist();
            return ok(st, config, "Status updated (demo local change).");
        }
        if (method === "delete") {
            store.statuses = store.statuses.filter((x) => x.id !== id);
            persist();
            return ok(true, config, "Status deleted (demo local change).");
        }
    }

    // ==================== LOAN TYPES ====================
    if (lowerPath === "/loantypes" && method === "get") {
        return paged(searchFilter(store.loanTypes, params.search, ["name", "code", "description"]), params, config);
    }
    if (lowerPath === "/loantypes" && method === "post") {
        if (!hasPerm(store, session, "LOAN_TYPE_MANAGE")) return fail(403, "Admin access required.", config);
        const item = { id: nextId(store), isActive: true, ...body };
        store.loanTypes.push(item);
        persist();
        return ok(item, config, "Loan product created (demo local change).");
    }
    if (/^\/loantypes\/\d+\/status$/.test(lowerPath) && method === "patch") {
        if (!hasPerm(store, session, "LOAN_TYPE_MANAGE")) return fail(403, "Admin access required.", config);
        const id = Number(lowerPath.split("/")[2]);
        const lt = store.loanTypes.find((x) => x.id === id);
        if (lt) lt.isActive = String(params.isActive) === "true";
        persist();
        return ok(lt, config, "Loan product status updated (demo local change).");
    }
    if (/^\/loantypes\/\d+$/.test(lowerPath)) {
        const id = Number(lowerPath.split("/")[2]);
        const lt = store.loanTypes.find((x) => x.id === id);
        if (method === "get") return lt ? ok(lt, config) : fail(404, "Loan product not found.", config);
        if (!hasPerm(store, session, "LOAN_TYPE_MANAGE")) return fail(403, "Admin access required.", config);
        if (method === "put") {
            if (lt) Object.assign(lt, body);
            persist();
            return ok(lt, config, "Loan product updated (demo local change).");
        }
        if (method === "delete") {
            store.loanTypes = store.loanTypes.filter((x) => x.id !== id);
            persist();
            return ok(true, config, "Loan product deleted (demo local change).");
        }
    }

    // ==================== LOAN APPLICATIONS ====================
    if (lowerPath === "/loanapplications" && method === "get") {
        let list = filterAppsByRole(store.applications, session);
        list = searchFilter(list, params.search, ["applicationNumber", "applicantName", "loanTypeName", "statusName"]);
        return paged(list, params, config);
    }
    if (lowerPath === "/loanapplications" && method === "post") {
        if (!hasPerm(store, session, "LOAN_APPLICATION_CREATE")) return fail(403, "Permission denied to submit loan applications.", config);
        const lt = store.loanTypes.find((x) => x.id === Number(body.loanTypeId)) || store.loanTypes[0];
        const id = nextId(store);
        const app = {
            id,
            applicationNumber: `APP-2026-${String(id).padStart(4, "0")}`,
            applicantUserId: session.userId,
            applicantName: session.fullName,
            applicantEmail: session.email,
            loanTypeId: lt.id,
            loanTypeName: lt.name,
            requiresGuarantor: lt.requiresGuarantor,
            hasVerifiedGuarantor: false,
            requestedAmount: Number(body.requestedAmount || 0),
            requestedTermMonths: Number(body.requestedTermMonths || 12),
            interestRate: lt.interestRate,
            purpose: body.purpose || "",
            statusId: 2,
            statusKey: "APPLICATION_SUBMITTED",
            statusName: "Submitted",
            assignedToUserId: null,
            assignedToUserName: null,
            assignedOfficerName: null,
            isDisbursed: false,
            remarks: "",
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        store.applications.unshift(app);
        persist();
        return ok(app, config, "Loan application submitted locally (Demo Mode).");
    }
    if (/^\/loanapplications\/\d+\/review$/.test(lowerPath) && method === "put") {
        if (!hasPerm(store, session, "LOAN_APPLICATION_REVIEW")) return fail(403, "Permission denied to review applications.", config);
        const id = Number(lowerPath.split("/")[2]);
        const app = filterAppsByRole(store.applications, session).find((a) => a.id === id);
        if (!app) return fail(404, "Application not found or not accessible.", config);
        const stKey = body.statusKey || "APPLICATION_UNDER_REVIEW";
        const st = store.statuses.find((s) => s.key === stKey) || { id: 3, key: "APPLICATION_UNDER_REVIEW", name: "UnderReview" };
        app.statusId = st.id;
        app.statusKey = st.key;
        app.statusName = st.name;
        app.remarks = body.remarks ?? app.remarks;
        app.updatedAt = new Date().toISOString();
        persist();
        return ok(app, config, "Application review saved locally (Demo Mode).");
    }
    if (/^\/loanapplications\/\d+$/.test(lowerPath) && method === "get") {
        const id = Number(lowerPath.split("/")[2]);
        const app = filterAppsByRole(store.applications, session).find((a) => a.id === id);
        return app ? ok(app, config) : fail(404, "Application not found or access denied.", config);
    }

    // ==================== ASSIGNMENTS, APPROVALS, DISBURSEMENTS ====================
    const assignMatch = lowerPath.match(/^\/loanapplicationassignments\/(\d+)\/assign$/);
    if (assignMatch && method === "post") {
        if (!hasPerm(store, session, "LOAN_APPLICATION_ASSIGN")) return fail(403, "Permission denied to assign applications.", config);
        const app = store.applications.find((a) => a.id === Number(assignMatch[1]));
        if (!app) return fail(404, "Application not found.", config);
        const officerId = Number(body.assignedToUserId || body.officerId || body.loanOfficerId);
        const officer = store.users.find((u) => u.id === officerId);
        app.assignedToUserId = officerId;
        app.assignedToUserName = officer?.fullName || "Loan Officer";
        app.assignedOfficerName = app.assignedToUserName;
        if (app.statusKey === "APPLICATION_SUBMITTED") {
            app.statusId = 3;
            app.statusKey = "APPLICATION_UNDER_REVIEW";
            app.statusName = "UnderReview";
        }
        app.updatedAt = new Date().toISOString();
        persist();
        return ok(app, config, "Application assigned locally (Demo Mode).");
    }

    const approveMatch = lowerPath.match(/^\/loanapprovals\/(\d+)\/(approve|reject)$/);
    if (approveMatch && method === "post") {
        const isApprove = approveMatch[2] === "approve";
        if (!hasPerm(store, session, isApprove ? "LOAN_APPLICATION_APPROVE" : "LOAN_APPLICATION_REJECT")) {
            return fail(403, "Permission denied for approval action.", config);
        }
        const app = store.applications.find((a) => a.id === Number(approveMatch[1]));
        if (!app) return fail(404, "Application not found.", config);
        if (isApprove && app.requiresGuarantor && !app.hasVerifiedGuarantor) {
            return fail(400, "Cannot approve: at least one verified guarantor is required.", config);
        }
        app.statusId = isApprove ? 5 : 6;
        app.statusKey = isApprove ? "APPLICATION_APPROVED" : "APPLICATION_REJECTED";
        app.statusName = isApprove ? "Approved" : "Rejected";
        app.remarks = body.remarks || app.remarks;
        app.updatedAt = new Date().toISOString();
        persist();
        return ok(app, config, `Application ${isApprove ? "approved" : "rejected"} locally (Demo Mode).`);
    }

    const disburseMatch = lowerPath.match(/^\/loandisbursements\/(\d+)\/disburse$/);
    if (disburseMatch && method === "post") {
        if (!hasPerm(store, session, "LOAN_DISBURSE")) return fail(403, "Permission denied to disburse loans.", config);
        const app = store.applications.find((a) => a.id === Number(disburseMatch[1]));
        if (!app) return fail(404, "Application not found.", config);
        if (app.statusKey !== "APPLICATION_APPROVED") return fail(400, "Only approved applications can be disbursed.", config);
        if (app.isDisbursed) return fail(409, "Loan already disbursed.", config);

        const principal = Number(app.requestedAmount);
        const rate = Number(app.interestRate);
        const term = Number(app.requestedTermMonths);
        const emi = Math.round(computeMonthlyInstallment(principal, rate, term) * 100) / 100;
        const totalPayable = Math.round(emi * term * 100) / 100;
        const totalInterest = Math.round((totalPayable - principal) * 100) / 100;
        const loanId = nextId(store);
        const loan = {
            id: loanId,
            loanNumber: `LN-2026-${String(loanId).padStart(4, "0")}`,
            loanApplicationId: app.id,
            borrowerId: app.applicantUserId,
            customerId: app.applicantUserId,
            borrowerName: app.applicantName,
            customerName: app.applicantName,
            borrowerEmail: app.applicantEmail,
            loanTypeId: app.loanTypeId,
            loanTypeName: app.loanTypeName,
            assignedToUserId: app.assignedToUserId,
            assignedOfficerName: app.assignedOfficerName || "Demo Loan Officer",
            principalAmount: principal,
            interestRate: rate,
            termMonths: term,
            monthlyInstallment: emi,
            totalInterestAmount: totalInterest,
            totalPayableAmount: totalPayable,
            paidAmount: 0,
            outstandingBalance: totalPayable,
            statusId: 16,
            statusKey: "LOAN_ACTIVE",
            statusName: "Active",
            disbursedAt: new Date().toISOString(),
            createdAt: new Date().toISOString()
        };
        store.loans.unshift(loan);
        app.isDisbursed = true;
        generateScheduleForLoan(store, loan, body.firstDueDate);
        persist();
        return ok(loan, config, "Loan disbursed locally with repayment schedule (Demo Mode).");
    }

    // ==================== DOCUMENTS ====================
    const docAppMatch = lowerPath.match(/^\/loandocuments\/application\/(\d+)$/);
    if (docAppMatch && method === "get") {
        const appId = Number(docAppMatch[1]);
        const app = filterAppsByRole(store.applications, session).find((a) => a.id === appId);
        if (!app) return fail(403, "Not authorized to access documents for this application.", config);
        return ok(store.documents.filter((d) => d.loanApplicationId === appId), config);
    }
    if (lowerPath === "/loandocuments" && method === "post") {
        if (!hasPerm(store, session, "LOAN_DOCUMENT_UPLOAD") && session.role !== "ADMIN") {
            return fail(403, "Permission denied to upload documents.", config);
        }
        const appId = Number(body.LoanApplicationId || body.loanApplicationId);
        const app = filterAppsByRole(store.applications, session).find((a) => a.id === appId);
        if (!app) return fail(403, "Application not accessible.", config);
        const doc = {
            id: nextId(store),
            loanApplicationId: appId,
            applicationNumber: app.applicationNumber,
            documentType: body.DocumentType || body.documentType || "Supporting Document",
            fileName: body.File?.name || body.file?.name || body.fileName || "demo_upload.pdf",
            contentType: body.File?.type || "application/pdf",
            fileSize: body.File?.size || 128000,
            statusId: 27,
            statusKey: "DOCUMENT_PENDING",
            statusName: "Pending",
            isVerified: false,
            createdAt: new Date().toISOString()
        };
        store.documents.unshift(doc);
        persist();
        return ok(doc, config, "Document uploaded locally (Demo Mode — no file sent to server).");
    }
    const docActionMatch = lowerPath.match(/^\/loandocuments\/(\d+)\/(verify|reject|download)$/);
    if (docActionMatch) {
        const docId = Number(docActionMatch[1]);
        const action = docActionMatch[2];
        const doc = store.documents.find((d) => d.id === docId);
        if (!doc) return fail(404, "Document not found.", config);
        if (!filterAppsByRole(store.applications, session).some((a) => a.id === doc.loanApplicationId)) {
            return fail(403, "Not authorized to access this document.", config);
        }
        if (action === "download" && method === "get") {
            const blob = new Blob([`Demo Document Preview: ${doc.fileName}\nType: ${doc.documentType}\nGenerated locally in Demo Mode.\n`], { type: "text/plain" });
            return rawResponse(blob, config, "text/plain");
        }
        if (!hasPerm(store, session, "LOAN_APPLICATION_REVIEW")) return fail(403, "Review permission required.", config);
        if (action === "verify") {
            doc.statusId = 28;
            doc.statusKey = "DOCUMENT_VERIFIED";
            doc.statusName = "Verified";
            doc.isVerified = true;
            doc.verifiedByUserId = session.userId;
            doc.verifiedAt = new Date().toISOString();
            doc.verificationRemarks = body.remarks || "Verified in Demo Mode.";
        } else if (action === "reject") {
            doc.statusId = 29;
            doc.statusKey = "DOCUMENT_REJECTED";
            doc.statusName = "Rejected";
            doc.isVerified = false;
            doc.rejectedByUserId = session.userId;
            doc.rejectedAt = new Date().toISOString();
            doc.rejectionRemarks = body.remarks || "Rejected in Demo Mode.";
        }
        persist();
        return ok(doc, config, `Document ${action}ed locally (Demo Mode).`);
    }
    if (/^\/loandocuments\/\d+$/.test(lowerPath) && method === "get") {
        const doc = store.documents.find((d) => d.id === Number(lowerPath.split("/")[2]));
        if (!doc) return fail(404, "Document not found.", config);
        if (!filterAppsByRole(store.applications, session).some((a) => a.id === doc.loanApplicationId)) {
            return fail(403, "Forbidden.", config);
        }
        return ok(doc, config);
    }

    // ==================== GUARANTORS ====================
    const gAppMatch = lowerPath.match(/^\/loanguarantors\/application\/(\d+)$/);
    if (gAppMatch && method === "get") {
        const appId = Number(gAppMatch[1]);
        if (!filterAppsByRole(store.applications, session).some((a) => a.id === appId)) {
            return fail(403, "Not authorized to view guarantors for this application.", config);
        }
        return ok(store.guarantors.filter((g) => g.loanApplicationId === appId), config);
    }
    if (lowerPath === "/loanguarantors" && method === "post") {
        if (!hasPerm(store, session, "LOAN_APPLICATION_CREATE")) return fail(403, "Permission denied.", config);
        const appId = Number(body.LoanApplicationId || body.loanApplicationId);
        const app = filterAppsByRole(store.applications, session).find((a) => a.id === appId);
        if (!app) return fail(403, "Application not accessible.", config);
        const g = {
            id: nextId(store),
            loanApplicationId: appId,
            applicationNumber: app.applicationNumber,
            fullName: body.FullName || body.fullName || "",
            nationalIdNumber: body.NationalIdNumber || body.nationalIdNumber || "",
            phoneNumber: body.PhoneNumber || body.phoneNumber || "",
            email: body.Email || body.email || "",
            relationship: body.Relationship || body.relationship || "",
            address: body.Address || body.address || "",
            statusId: 8,
            statusKey: "GUARANTOR_PENDING",
            statusName: "Pending",
            isVerified: false,
            createdAt: new Date().toISOString()
        };
        store.guarantors.unshift(g);
        persist();
        return ok(g, config, "Guarantor added locally (Demo Mode).");
    }
    const gActionMatch = lowerPath.match(/^\/loanguarantors\/(\d+)\/(verify|reject)$/);
    if (gActionMatch && method === "put") {
        if (!hasPerm(store, session, "LOAN_APPLICATION_REVIEW")) return fail(403, "Review permission required.", config);
        const g = store.guarantors.find((x) => x.id === Number(gActionMatch[1]));
        if (!g) return fail(404, "Guarantor not found.", config);
        const isVerify = gActionMatch[2] === "verify";
        g.statusId = isVerify ? 9 : 10;
        g.statusKey = isVerify ? "GUARANTOR_VERIFIED" : "GUARANTOR_REJECTED";
        g.statusName = isVerify ? "Verified" : "Rejected";
        g.isVerified = isVerify;
        g.verifiedByUserId = isVerify ? session.userId : undefined;
        g.verifiedAt = isVerify ? new Date().toISOString() : undefined;
        const app = store.applications.find((a) => a.id === g.loanApplicationId);
        if (app && isVerify) app.hasVerifiedGuarantor = true;
        persist();
        return ok(g, config, `Guarantor ${isVerify ? "verified" : "rejected"} locally (Demo Mode).`);
    }
    if (/^\/loanguarantors\/\d+$/.test(lowerPath)) {
        const gId = Number(lowerPath.split("/")[2]);
        const g = store.guarantors.find((x) => x.id === gId);
        if (!g) return fail(404, "Guarantor not found.", config);
        if (method === "get") return ok(g, config);
        if (!hasPerm(store, session, "LOAN_APPLICATION_CREATE")) return fail(403, "Permission denied.", config);
        if (method === "put") {
            Object.assign(g, {
                fullName: body.FullName ?? body.fullName ?? g.fullName,
                nationalIdNumber: body.NationalIdNumber ?? body.nationalIdNumber ?? g.nationalIdNumber,
                phoneNumber: body.PhoneNumber ?? body.phoneNumber ?? g.phoneNumber,
                email: body.Email ?? body.email ?? g.email,
                relationship: body.Relationship ?? body.relationship ?? g.relationship,
                address: body.Address ?? body.address ?? g.address
            });
            persist();
            return ok(g, config, "Guarantor updated locally (Demo Mode).");
        }
        if (method === "delete") {
            store.guarantors = store.guarantors.filter((x) => x.id !== gId);
            persist();
            return ok(true, config, "Guarantor removed locally (Demo Mode).");
        }
    }

    // ==================== LOANS & SCHEDULES ====================
    if (lowerPath === "/loans/my-loans" && method === "get") {
        const list = store.loans.filter((l) => l.borrowerId === session.userId);
        return paged(searchFilter(list, params.search, ["loanNumber", "loanTypeName"]), params, config);
    }
    if (lowerPath === "/loans" && method === "get") {
        let list = filterLoansByRole(store.loans, session);
        if (params.statusKey || params.status) {
            const sk = String(params.statusKey || params.status).toLowerCase();
            list = list.filter((l) => l.statusKey.toLowerCase().includes(sk) || l.statusName.toLowerCase().includes(sk));
        }
        list = searchFilter(list, params.search, ["loanNumber", "borrowerName", "loanTypeName"]);
        return paged(list, params, config);
    }
    const loanSubMatch = lowerPath.match(/^\/loans\/(\d+)\/(repayment-schedule|repayments)$/);
    if (loanSubMatch && method === "get") {
        const loanId = Number(loanSubMatch[1]);
        const loan = filterLoansByRole(store.loans, session).find((l) => l.id === loanId);
        if (!loan) return fail(403, "Loan not found or access denied.", config);
        if (loanSubMatch[2] === "repayment-schedule") {
            return ok(store.schedules.filter((s) => s.loanId === loanId), config);
        }
        return ok(store.repayments.filter((r) => r.loanId === loanId), config);
    }
    if (/^\/loans\/\d+$/.test(lowerPath) && method === "get") {
        const loan = filterLoansByRole(store.loans, session).find((l) => l.id === Number(lowerPath.split("/")[2]));
        return loan ? ok(loan, config) : fail(404, "Loan not found or access denied.", config);
    }

    const schedGenMatch = lowerPath.match(/^\/repaymentschedules\/(\d+)\/generate$/);
    if (schedGenMatch && method === "post") {
        if (!hasPerm(store, session, "LOAN_DISBURSE") && session.role !== "ADMIN") return fail(403, "Permission denied.", config);
        const loan = store.loans.find((l) => l.id === Number(schedGenMatch[1]));
        if (!loan) return fail(404, "Loan not found.", config);
        const rows = generateScheduleForLoan(store, loan, body.firstDueDate);
        persist();
        return ok(rows, config, "Repayment schedule generated locally (Demo Mode).");
    }
    const schedLoanMatch = lowerPath.match(/^\/repaymentschedules\/loan\/(\d+)$/);
    if (schedLoanMatch && method === "get") {
        const loanId = Number(schedLoanMatch[1]);
        if (!filterLoansByRole(store.loans, session).some((l) => l.id === loanId)) {
            return fail(403, "Access denied.", config);
        }
        return ok(store.schedules.filter((s) => s.loanId === loanId), config);
    }

    // ==================== REPAYMENTS ====================
    if (lowerPath === "/repayments/my-payments" && method === "get") {
        return paged(store.repayments.filter((r) => r.payerUserId === session.userId), params, config);
    }
    if (lowerPath === "/repayments/pending" && method === "get") {
        if (!hasPerm(store, session, "REPAYMENT_VERIFY")) return fail(403, "Permission denied.", config);
        return ok(store.repayments.filter((r) => r.statusKey === "REPAYMENT_PENDING"), config);
    }
    if (lowerPath === "/repayments" && method === "get") {
        const list = filterRepaymentsByRole(store.repayments, store.loans, session);
        return paged(searchFilter(list, params.search, ["loanNumber", "referenceNumber", "payerName"]), params, config);
    }
    if (lowerPath === "/repayments" && method === "post") {
        if (!hasPerm(store, session, "REPAYMENT_CREATE")) return fail(403, "Permission denied to submit payments.", config);
        const loanId = Number(body.loanId);
        const schedId = Number(body.repaymentScheduleId);
        const loan = store.loans.find((l) => l.id === loanId);
        if (!loan || (session.role === "CUSTOMER" && loan.borrowerId !== session.userId)) {
            return fail(403, "You can only submit payments for your own loan.", config);
        }
        if (store.repayments.some((r) => r.repaymentScheduleId === schedId && r.statusKey === "REPAYMENT_PENDING")) {
            return fail(409, "A pending payment already exists for this installment.", config);
        }
        const sched = store.schedules.find((s) => s.id === schedId);
        const rep = {
            id: nextId(store),
            loanId,
            loanNumber: loan.loanNumber,
            repaymentScheduleId: schedId,
            installmentNumber: sched?.installmentNumber || 1,
            payerUserId: session.userId,
            payerName: session.fullName,
            customerName: session.fullName,
            amount: Number(body.amount || 0),
            principalAllocated: 0,
            interestAllocated: 0,
            paymentDate: new Date().toISOString(),
            paymentMethod: body.paymentMethod || "BankTransfer",
            referenceNumber: body.referenceNumber || `DEMO-TXN-${store.nextId}`,
            statusId: 23,
            statusKey: "REPAYMENT_PENDING",
            statusName: "Pending",
            remarks: body.remarks || "",
            createdAt: new Date().toISOString()
        };
        store.repayments.unshift(rep);
        persist();
        return ok(rep, config, "Payment submitted locally for verification (Demo Mode).");
    }
    const repActionMatch = lowerPath.match(/^\/repayments\/(\d+)\/(verify|reject)$/);
    if (repActionMatch && method === "post") {
        if (!hasPerm(store, session, "REPAYMENT_VERIFY")) return fail(403, "Only Admin or Head Manager can verify/reject payments.", config);
        const rep = store.repayments.find((r) => r.id === Number(repActionMatch[1]));
        if (!rep) return fail(404, "Repayment not found.", config);
        if (rep.statusKey !== "REPAYMENT_PENDING") return fail(409, "This payment has already been processed.", config);

        if (repActionMatch[2] === "verify") {
            const loan = store.loans.find((l) => l.id === rep.loanId);
            const sched = store.schedules.find((s) => s.id === rep.repaymentScheduleId);
            const interestLeft = sched ? Math.max(0, sched.interestAmount - Math.min(sched.paidAmount, sched.interestAmount)) : 0;
            const interestAlloc = Math.min(rep.amount, interestLeft);
            const principalAlloc = Math.max(0, Math.round((rep.amount - interestAlloc) * 100) / 100);

            rep.statusId = 24;
            rep.statusKey = "REPAYMENT_COMPLETED";
            rep.statusName = "Completed";
            rep.interestAllocated = interestAlloc;
            rep.principalAllocated = principalAlloc;
            rep.verifiedByUserId = session.userId;
            rep.verifiedAt = new Date().toISOString();
            rep.remarks = body.remarks || "Verified locally in Demo Mode.";

            if (sched) {
                sched.paidAmount = Math.round((sched.paidAmount + rep.amount) * 100) / 100;
                sched.remainingAmount = Math.max(0, Math.round((sched.totalDue - sched.paidAmount) * 100) / 100);
                sched.remainingDue = sched.remainingAmount;
                if (sched.remainingAmount <= 0) {
                    sched.statusId = 21;
                    sched.statusKey = "SCHEDULE_PAID";
                    sched.statusName = "Paid";
                } else {
                    sched.statusId = 20;
                    sched.statusKey = "SCHEDULE_PARTIALLY_PAID";
                    sched.statusName = "PartiallyPaid";
                }
            }
            if (loan) {
                loan.paidAmount = Math.round((loan.paidAmount + rep.amount) * 100) / 100;
                loan.outstandingBalance = Math.max(0, Math.round((loan.outstandingBalance - rep.amount) * 100) / 100);
                if (loan.outstandingBalance <= 0) {
                    loan.statusId = 17;
                    loan.statusKey = "LOAN_CLOSED";
                    loan.statusName = "Closed";
                }
            }
        } else {
            rep.statusId = 25;
            rep.statusKey = "REPAYMENT_FAILED";
            rep.statusName = "Failed";
            rep.remarks = body.remarks || "Rejected locally in Demo Mode.";
        }
        persist();
        return ok(rep, config, `Repayment ${repActionMatch[2]}ed locally (Demo Mode).`);
    }
    if (/^\/repayments\/\d+$/.test(lowerPath) && method === "get") {
        const rep = filterRepaymentsByRole(store.repayments, store.loans, session).find((r) => r.id === Number(lowerPath.split("/")[2]));
        return rep ? ok(rep, config) : fail(404, "Repayment not found or access denied.", config);
    }

    // ==================== LATE PAYMENT POLICIES & PENALTIES ====================
    if (lowerPath === "/late-payment-policies" && method === "get") {
        if (!hasPerm(store, session, "LATE_POLICY_VIEW")) return fail(403, "Permission denied.", config);
        return ok(store.latePaymentPolicies, config);
    }
    if (lowerPath === "/late-payment-policies" && method === "post") {
        if (!hasPerm(store, session, "LATE_POLICY_MANAGE")) return fail(403, "Admin access required.", config);
        const p = { id: nextId(store), isActive: true, createdAt: new Date().toISOString(), ...body };
        store.latePaymentPolicies.unshift(p);
        persist();
        return ok(p, config, "Policy created locally (Demo Mode).");
    }
    if (/^\/late-payment-policies\/\d+$/.test(lowerPath)) {
        const id = Number(lowerPath.split("/")[2]);
        const p = store.latePaymentPolicies.find((x) => x.id === id);
        if (method === "get") return p ? ok(p, config) : fail(404, "Policy not found.", config);
        if (!hasPerm(store, session, "LATE_POLICY_MANAGE")) return fail(403, "Admin access required.", config);
        if (method === "put" && p) {
            Object.assign(p, body);
            persist();
            return ok(p, config, "Policy updated locally (Demo Mode).");
        }
    }
    if (lowerPath === "/loan-penalties/overdue-installments" && method === "get") {
        if (!hasPerm(store, session, "PENALTY_VIEW")) return fail(403, "Permission denied.", config);
        const overdue = store.schedules.filter((s) => s.statusKey === "SCHEDULE_OVERDUE");
        return paged(overdue, params, config);
    }
    if (lowerPath === "/loan-penalties/summary" && method === "get") {
        if (!hasPerm(store, session, "PENALTY_VIEW")) return fail(403, "Permission denied.", config);
        const totalPenalty = store.penalties.reduce((s, p) => s + Number(p.penaltyAmount || 0), 0);
        const totalWaived = store.penalties.reduce((s, p) => s + Number(p.waivedAmount || 0), 0);
        return ok({
            totalOverdueInstallments: store.schedules.filter((s) => s.statusKey === "SCHEDULE_OVERDUE").length,
            totalPenaltiesCount: store.penalties.length,
            totalPenaltyAmount: totalPenalty,
            totalWaivedAmount: totalWaived,
            totalOutstandingPenaltyAmount: totalPenalty - totalWaived
        }, config);
    }
    if (lowerPath === "/loan-penalties" && method === "get") {
        if (!hasPerm(store, session, "PENALTY_VIEW")) return fail(403, "Permission denied.", config);
        return paged(store.penalties, params, config);
    }
    if (/^\/loan-penalties\/loan\/\d+$/.test(lowerPath) && method === "get") {
        const loanId = Number(lowerPath.split("/")[3]);
        if (!filterLoansByRole(store.loans, session).some((l) => l.id === loanId)) return fail(403, "Access denied.", config);
        return ok(store.penalties.filter((p) => p.loanId === loanId), config);
    }
    if (/^\/loan-penalties\/installment\/\d+$/.test(lowerPath) && method === "get") {
        const schedId = Number(lowerPath.split("/")[3]);
        const sched = store.schedules.find((s) => s.id === schedId);
        if (!sched || !filterLoansByRole(store.loans, session).some((l) => l.id === sched.loanId)) return fail(403, "Access denied.", config);
        const penalties = store.penalties.filter((p) => p.repaymentScheduleId === schedId);
        const penaltyTotal = penalties.reduce((s, p) => s + Number(p.outstandingPenaltyAmount || 0), 0);
        return ok({
            repaymentScheduleId: schedId,
            installmentNumber: sched.installmentNumber,
            baseRemainingDue: sched.remainingDue,
            outstandingPenaltyAmount: penaltyTotal,
            totalPayableNow: sched.remainingDue + penaltyTotal,
            penalties
        }, config);
    }
    if (/^\/loan-penalties\/\d+\/waive$/.test(lowerPath) && method === "post") {
        if (!hasPerm(store, session, "PENALTY_WAIVE")) return fail(403, "Permission denied.", config);
        const p = store.penalties.find((x) => x.id === Number(lowerPath.split("/")[2]));
        if (!p) return fail(404, "Penalty not found.", config);
        const waiveAmt = Math.min(Number(body.waivedAmount || body.amount || p.outstandingPenaltyAmount), p.outstandingPenaltyAmount);
        p.waivedAmount = Math.round((p.waivedAmount + waiveAmt) * 100) / 100;
        p.outstandingPenaltyAmount = Math.max(0, Math.round((p.penaltyAmount - p.waivedAmount) * 100) / 100);
        p.status = p.outstandingPenaltyAmount <= 0 ? "Waived" : "PartiallyWaived";
        persist();
        return ok(p, config, "Penalty waived locally (Demo Mode).");
    }
    if (lowerPath === "/loan-penalties/process" && method === "post") {
        if (!hasPerm(store, session, "PENALTY_PROCESS")) return fail(403, "Permission denied.", config);
        return ok({ processedCount: 0, penaltiesApplied: 0, message: "Demo simulation complete — no database rows modified." }, config);
    }

    // ==================== REPORTS ====================
    if (lowerPath.startsWith("/reports/")) {
        if (!hasPerm(store, session, "LOAN_VIEW") && !hasPerm(store, session, "REPAYMENT_VIEW")) {
            return fail(403, "Permission denied to access reports.", config);
        }
        const isCustomerStatement = lowerPath.includes("customer-statement/");
        if (session.role === "CUSTOMER" && !isCustomerStatement) {
            return fail(403, "Customers cannot access portfolio reports.", config);
        }
        const loans = filterLoansByRole(store.loans, session);
        const reps = filterRepaymentsByRole(store.repayments, store.loans, session);
        const loanIds = new Set(loans.map((l) => l.id));
        const scheds = store.schedules.filter((s) => loanIds.has(s.loanId));

        let rows;
        if (lowerPath.includes("repayments")) rows = reps;
        else if (lowerPath.includes("outstanding")) rows = loans.filter((l) => l.outstandingBalance > 0);
        else if (lowerPath.includes("pending-installments")) rows = scheds.filter((s) => s.statusKey === "SCHEDULE_PENDING");
        else if (lowerPath.includes("overdue-installments")) rows = scheds.filter((s) => s.statusKey === "SCHEDULE_OVERDUE");
        else if (lowerPath.includes("disbursements")) rows = loans;
        else if (lowerPath.includes("customer-statement/")) {
            const loanId = Number(lowerPath.split("/")[3]);
            const loan = loans.find((l) => l.id === loanId);
            if (!loan) return fail(404, "Loan not found or access denied.", config);
            if (lowerPath.endsWith("export-csv")) return rawResponse(toCsvBlob(store.schedules.filter((s) => s.loanId === loanId)), config);
            return ok({ loan, schedules: store.schedules.filter((s) => s.loanId === loanId), repayments: store.repayments.filter((r) => r.loanId === loanId) }, config);
        } else rows = loans;

        if (lowerPath.endsWith("export-csv")) {
            return rawResponse(toCsvBlob(rows), config);
        }
        return ok(rows, config);
    }

    // ==================== AI CHAT (ISOLATED DEMO PREVIEW) ====================
    if (lowerPath === "/aichat/conversations" && method === "get") {
        return ok(
            store.aiConversations.map((c) => ({
                id: c.id,
                title: c.title,
                createdAt: c.createdAt,
                updatedAt: c.updatedAt
            })),
            config
        );
    }
    const aiConvMatch = lowerPath.match(/^\/aichat\/conversations\/(\d+)$/);
    if (aiConvMatch) {
        const id = Number(aiConvMatch[1]);
        if (method === "get") {
            const conv = store.aiConversations.find((c) => c.id === id);
            return conv ? ok(conv, config) : fail(404, "Conversation not found.", config);
        }
        if (method === "delete") {
            store.aiConversations = store.aiConversations.filter((c) => c.id !== id);
            persist();
            return ok(true, config, "Demo conversation deleted.");
        }
    }
    if (lowerPath === "/aichat/message" && method === "post") {
        const question = String(body.question || "").trim();
        if (!question) return fail(400, "Question is required.", config);
        let conv = body.conversationId
            ? store.aiConversations.find((c) => c.id === Number(body.conversationId))
            : null;
        if (!conv) {
            conv = {
                id: nextId(store),
                title: question.length > 42 ? question.slice(0, 42) + "..." : question,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                messages: []
            };
            store.aiConversations.unshift(conv);
        }
        const userMsg = { id: nextId(store), role: "user", content: question, createdAt: new Date().toISOString() };
        const assistantMsg = {
            id: nextId(store),
            role: "assistant",
            content: buildDemoAIReply(question, store, session),
            createdAt: new Date().toISOString()
        };
        conv.messages.push(userMsg, assistantMsg);
        conv.updatedAt = new Date().toISOString();
        persist();
        return ok(
            {
                conversationId: conv.id,
                title: conv.title,
                userMessage: userMsg,
                assistantMessage: assistantMsg,
                answer: assistantMsg.content,
                sources: []
            },
            config,
            "Demo preview response (no backend AI request sent)."
        );
    }

    return fail(404, `Demo Mode endpoint not implemented: ${method.toUpperCase()} ${path}`, config);
}
