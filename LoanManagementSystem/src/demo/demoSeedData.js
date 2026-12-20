// Demo dataset aligned with existing LMS entities, Statuses, Roles, Menus, Permissions,
// and the loan products already defined in src/components/landing/LoanTypesSection.jsx.

export const DEMO_STORE_KEY = "lms_demo_store_v1";

const isoDaysAgo = (days) => {
    const d = new Date();
    d.setDate(d.getDate() - days);
    return d.toISOString();
};

const isoMonthsFromNow = (months, dayOffset = 0) => {
    const d = new Date();
    d.setMonth(d.getMonth() + months);
    d.setDate(d.getDate() + dayOffset);
    return d.toISOString();
};

const makePermissions = () => [
    { id: 1, key: "DASHBOARD_VIEW", name: "View Dashboard", description: "Access role dashboard overview", isActive: true },
    { id: 2, key: "USER_VIEW", name: "View Users", description: "View user directory", isActive: true },
    { id: 3, key: "USER_CREATE", name: "Create Users", description: "Create user profiles", isActive: true },
    { id: 4, key: "USER_UPDATE", name: "Update Users", description: "Edit user profiles", isActive: true },
    { id: 5, key: "USER_DELETE", name: "Delete Users", description: "Delete user profiles", isActive: true },
    { id: 6, key: "ROLE_VIEW", name: "View Roles", description: "View system roles", isActive: true },
    { id: 7, key: "ROLE_MANAGE", name: "Manage Roles", description: "Create or update roles", isActive: true },
    { id: 8, key: "ROLE_DELETE", name: "Delete Roles", description: "Remove roles", isActive: true },
    { id: 9, key: "PERMISSION_VIEW", name: "View Permissions", description: "View permission catalog", isActive: true },
    { id: 10, key: "PERMISSION_MANAGE", name: "Manage Permissions", description: "Manage permissions and assignments", isActive: true },
    { id: 11, key: "ROLE_PERMISSION_VIEW", name: "View Role Permissions", description: "Inspect role permission matrix", isActive: true },
    { id: 12, key: "USER_PERMISSION_VIEW", name: "View User Permissions", description: "Inspect user permission overrides", isActive: true },
    { id: 13, key: "MENU_VIEW", name: "View Menus", description: "View system menus", isActive: true },
    { id: 14, key: "MENU_MANAGE", name: "Manage Menus", description: "Create, update, and assign menus", isActive: true },
    { id: 15, key: "ROLE_MENU_VIEW", name: "View Role Menus", description: "Inspect role menu mappings", isActive: true },
    { id: 16, key: "USER_MENU_VIEW", name: "View User Menus", description: "Inspect user menu overrides", isActive: true },
    { id: 17, key: "STATUS_MANAGE", name: "Manage Statuses", description: "Manage workflow statuses", isActive: true },
    { id: 18, key: "LOAN_TYPE_VIEW", name: "View Loan Types", description: "View loan products", isActive: true },
    { id: 19, key: "LOAN_TYPE_MANAGE", name: "Manage Loan Types", description: "Create, edit, and toggle loan types", isActive: true },
    { id: 20, key: "LOAN_APPLICATION_VIEW", name: "View Loan Applications", description: "View loan applications", isActive: true },
    { id: 21, key: "LOAN_APPLICATION_CREATE", name: "Create Loan Applications", description: "Submit applications and manage guarantors", isActive: true },
    { id: 22, key: "LOAN_APPLICATION_REVIEW", name: "Review Loan Applications", description: "Review applications, documents, and guarantors", isActive: true },
    { id: 23, key: "LOAN_APPLICATION_ASSIGN", name: "Assign Loan Applications", description: "Assign applications to loan officers", isActive: true },
    { id: 24, key: "LOAN_APPLICATION_APPROVE", name: "Approve Loan Applications", description: "Approve reviewed applications", isActive: true },
    { id: 25, key: "LOAN_APPLICATION_REJECT", name: "Reject Loan Applications", description: "Reject loan applications", isActive: true },
    { id: 26, key: "LOAN_DISBURSE", name: "Disburse Loans", description: "Disburse approved loans and generate schedules", isActive: true },
    { id: 27, key: "LOAN_DOCUMENT_VIEW", name: "View Loan Documents", description: "View uploaded application documents", isActive: true },
    { id: 28, key: "LOAN_DOCUMENT_UPLOAD", name: "Upload Loan Documents", description: "Upload application documents", isActive: true },
    { id: 29, key: "LOAN_VIEW", name: "View Loans", description: "View loans and loan reports", isActive: true },
    { id: 30, key: "REPAYMENT_SCHEDULE_VIEW", name: "View Repayment Schedules", description: "View loan installment schedules", isActive: true },
    { id: 31, key: "REPAYMENT_VIEW", name: "View Repayments", description: "View repayment history and reports", isActive: true },
    { id: 32, key: "REPAYMENT_CREATE", name: "Submit Repayments", description: "Submit loan installment payments", isActive: true },
    { id: 33, key: "REPAYMENT_VERIFY", name: "Verify Repayments", description: "Verify or reject submitted payments", isActive: true },
    { id: 34, key: "LATE_POLICY_VIEW", name: "View Late Payment Policies", description: "View penalty policy configurations", isActive: true },
    { id: 35, key: "LATE_POLICY_MANAGE", name: "Manage Late Payment Policies", description: "Create and edit penalty policies", isActive: true },
    { id: 36, key: "PENALTY_VIEW", name: "View Overdue Penalties", description: "Inspect overdue installments and penalties", isActive: true },
    { id: 37, key: "PENALTY_WAIVE", name: "Waive Penalties", description: "Waive accrued overdue penalties", isActive: true },
    { id: 38, key: "PENALTY_PROCESS", name: "Process Penalties", description: "Run penalty calculation job", isActive: true }
];

const makeMenus = () => [
    { id: 1, name: "Dashboard", key: "DASHBOARD", route: "/dashboard", icon: "dashboard", parentMenuId: null, displayOrder: 1, isActive: true },
    { id: 2, name: "AI Assistant", key: "AI_CHAT", route: "/ai-chat", icon: "bot", parentMenuId: null, displayOrder: 2, isActive: true },

    // Loan Operations
    { id: 10, name: "Loan Operations", key: "LOAN_OPERATIONS", route: null, icon: "landmark", parentMenuId: null, displayOrder: 3, isActive: true },
    { id: 11, name: "Loan Products", key: "LOAN_TYPES", route: "/loan-types", icon: "layers", parentMenuId: 10, displayOrder: 1, isActive: true },
    { id: 12, name: "Loan Applications", key: "LOAN_APPLICATIONS", route: "/loan-applications", icon: "file-text", parentMenuId: 10, displayOrder: 2, isActive: true },
    { id: 13, name: "Application Assignments", key: "APPLICATION_ASSIGNMENTS", route: "/application-assignments", icon: "user-check", parentMenuId: 10, displayOrder: 3, isActive: true },
    { id: 14, name: "Loan Approvals", key: "LOAN_APPROVALS", route: "/loan-approvals", icon: "check-circle", parentMenuId: 10, displayOrder: 4, isActive: true },
    { id: 15, name: "Loan Documents", key: "LOAN_DOCUMENTS", route: "/loan-documents", icon: "folder", parentMenuId: 10, displayOrder: 5, isActive: true },
    { id: 16, name: "Loan Guarantors", key: "LOAN_GUARANTORS", route: "/loan-guarantors", icon: "shield-check", parentMenuId: 10, displayOrder: 6, isActive: true },
    { id: 17, name: "Loans", key: "LOANS", route: "/loans", icon: "wallet", parentMenuId: 10, displayOrder: 7, isActive: true },

    // Repayment Management
    { id: 20, name: "Repayment Management", key: "REPAYMENT_MANAGEMENT", route: null, icon: "credit-card", parentMenuId: null, displayOrder: 4, isActive: true },
    { id: 21, name: "Repayment Schedules", key: "REPAYMENT_SCHEDULES", route: "/repayment-schedules", icon: "calendar-days", parentMenuId: 20, displayOrder: 1, isActive: true },
    { id: 22, name: "Repayments", key: "REPAYMENTS", route: "/repayments", icon: "list-checks", parentMenuId: 20, displayOrder: 2, isActive: true },
    { id: 23, name: "Late Payment Policies", key: "LATE_PAYMENT_POLICIES", route: "/late-payment-policies", icon: "settings", parentMenuId: 20, displayOrder: 3, isActive: true },
    { id: 24, name: "Overdue & Penalties", key: "OVERDUE_PENALTIES", route: "/overdue-penalties", icon: "bell", parentMenuId: 20, displayOrder: 4, isActive: true },

    // Reports
    { id: 30, name: "Reports & Analytics", key: "REPORTS", route: "/reports", icon: "clipboard-list", parentMenuId: null, displayOrder: 5, isActive: true },

    // Administration (Admin only)
    { id: 40, name: "Administration", key: "ADMINISTRATION", route: null, icon: "settings", parentMenuId: null, displayOrder: 6, isActive: true },
    { id: 41, name: "Users", key: "USERS", route: "/users", icon: "users", parentMenuId: 40, displayOrder: 1, isActive: true },
    { id: 42, name: "Roles", key: "ROLES", route: "/roles", icon: "shield", parentMenuId: 40, displayOrder: 2, isActive: true },
    { id: 43, name: "Permissions", key: "PERMISSIONS", route: "/permissions", icon: "key-round", parentMenuId: 40, displayOrder: 3, isActive: true },
    { id: 44, name: "Role Permissions", key: "ROLE_PERMISSIONS", route: "/role-permissions", icon: "list", parentMenuId: 40, displayOrder: 4, isActive: true },
    { id: 45, name: "User Permissions", key: "USER_PERMISSIONS", route: "/user-permissions", icon: "user-check", parentMenuId: 40, displayOrder: 5, isActive: true },
    { id: 46, name: "Menus", key: "MENUS", route: "/menus", icon: "layout-list", parentMenuId: 40, displayOrder: 6, isActive: true },
    { id: 47, name: "Role Menus", key: "ROLE_MENUS", route: "/role-menus", icon: "list-check", parentMenuId: 40, displayOrder: 7, isActive: true },
    { id: 48, name: "User Menus", key: "USER_MENUS", route: "/user-menus", icon: "user", parentMenuId: 40, displayOrder: 8, isActive: true },
    { id: 49, name: "Statuses", key: "STATUSES", route: "/statuses", icon: "clipboard-check", parentMenuId: 40, displayOrder: 9, isActive: true }
];

const ROLE_MENU_KEYS = {
    1: "ALL", // ADMIN
    2: [
        "DASHBOARD", "AI_CHAT",
        "LOAN_OPERATIONS", "LOAN_TYPES", "LOAN_APPLICATIONS", "APPLICATION_ASSIGNMENTS", "LOAN_APPROVALS", "LOAN_DOCUMENTS", "LOAN_GUARANTORS", "LOANS",
        "REPAYMENT_MANAGEMENT", "REPAYMENT_SCHEDULES", "REPAYMENTS", "LATE_PAYMENT_POLICIES", "OVERDUE_PENALTIES",
        "REPORTS"
    ], // MANAGER
    3: [
        "DASHBOARD", "AI_CHAT",
        "LOAN_OPERATIONS", "LOAN_TYPES", "LOAN_APPLICATIONS", "LOAN_DOCUMENTS", "LOAN_GUARANTORS", "LOANS",
        "REPAYMENT_MANAGEMENT", "REPAYMENT_SCHEDULES", "REPAYMENTS", "OVERDUE_PENALTIES",
        "REPORTS"
    ], // OFFICER
    4: [
        "DASHBOARD", "AI_CHAT",
        "LOAN_OPERATIONS", "LOAN_APPLICATIONS", "LOAN_DOCUMENTS", "LOAN_GUARANTORS", "LOANS",
        "REPAYMENT_MANAGEMENT", "REPAYMENT_SCHEDULES", "REPAYMENTS"
    ] // CUSTOMER
};

const ROLE_PERMISSION_KEYS = {
    1: "ALL", // ADMIN
    2: [
        "DASHBOARD_VIEW", "USER_VIEW",
        "LOAN_TYPE_VIEW",
        "LOAN_APPLICATION_VIEW", "LOAN_APPLICATION_REVIEW", "LOAN_APPLICATION_ASSIGN",
        "LOAN_APPLICATION_APPROVE", "LOAN_APPLICATION_REJECT",
        "LOAN_DISBURSE", "LOAN_DOCUMENT_VIEW", "LOAN_VIEW",
        "REPAYMENT_SCHEDULE_VIEW", "REPAYMENT_VIEW", "REPAYMENT_VERIFY",
        "LATE_POLICY_VIEW", "PENALTY_VIEW", "PENALTY_WAIVE", "PENALTY_PROCESS"
    ], // MANAGER
    3: [
        "DASHBOARD_VIEW", "USER_VIEW",
        "LOAN_TYPE_VIEW",
        "LOAN_APPLICATION_VIEW", "LOAN_APPLICATION_REVIEW",
        "LOAN_DOCUMENT_VIEW", "LOAN_VIEW",
        "REPAYMENT_SCHEDULE_VIEW", "REPAYMENT_VIEW",
        "PENALTY_VIEW"
    ], // OFFICER
    4: [
        "DASHBOARD_VIEW",
        "LOAN_TYPE_VIEW",
        "LOAN_APPLICATION_VIEW", "LOAN_APPLICATION_CREATE",
        "LOAN_DOCUMENT_VIEW", "LOAN_DOCUMENT_UPLOAD",
        "LOAN_VIEW",
        "REPAYMENT_SCHEDULE_VIEW", "REPAYMENT_VIEW", "REPAYMENT_CREATE"
    ] // CUSTOMER
};

export function createInitialDemoStore() {
    const roles = [
        { id: 1, name: "Admin", key: "ADMIN", description: "System administrator with full access to roles, users, permissions, and operations.", isActive: true, createdAt: isoDaysAgo(180) },
        { id: 2, name: "Head Manager", key: "MANAGER", description: "Manages loan assignments, approvals, disbursements, and repayment verification.", isActive: true, createdAt: isoDaysAgo(180) },
        { id: 3, name: "Loan Officer", key: "OFFICER", description: "Reviews assigned loan applications, documents, and guarantors.", isActive: true, createdAt: isoDaysAgo(180) },
        { id: 4, name: "Customer", key: "CUSTOMER", description: "Applies for loans, uploads documents, and submits repayments.", isActive: true, createdAt: isoDaysAgo(180) }
    ];

    const users = [
        { id: 9001, fullName: "Demo Admin", email: "admin@lms.demo", phoneNumber: "0300-1000001", roleId: 1, roleName: "Admin", roleKey: "ADMIN", isActive: true, createdAt: isoDaysAgo(120) },
        { id: 9002, fullName: "Demo Head Manager", email: "manager@lms.demo", phoneNumber: "0300-1000002", roleId: 2, roleName: "Head Manager", roleKey: "MANAGER", isActive: true, createdAt: isoDaysAgo(110) },
        { id: 9003, fullName: "Demo Loan Officer", email: "officer@lms.demo", phoneNumber: "0300-1000003", roleId: 3, roleName: "Loan Officer", roleKey: "OFFICER", isActive: true, createdAt: isoDaysAgo(100) },
        { id: 9010, fullName: "Bilal Siddiqui", email: "bilal.officer@lms.internal", phoneNumber: "0300-1000010", roleId: 3, roleName: "Loan Officer", roleKey: "OFFICER", isActive: true, createdAt: isoDaysAgo(95) },
        { id: 9004, fullName: "Demo Customer", email: "customer@lms.demo", phoneNumber: "0321-5550104", roleId: 4, roleName: "Customer", roleKey: "CUSTOMER", isActive: true, createdAt: isoDaysAgo(90) },
        { id: 9005, fullName: "Sara Malik", email: "sara.malik@lms.internal", phoneNumber: "0333-5550105", roleId: 4, roleName: "Customer", roleKey: "CUSTOMER", isActive: true, createdAt: isoDaysAgo(80) }
    ];

    const statuses = [
        { id: 1, category: "Application", name: "Draft", key: "APPLICATION_DRAFT", sortOrder: 1, isActive: true },
        { id: 2, category: "Application", name: "Submitted", key: "APPLICATION_SUBMITTED", sortOrder: 2, isActive: true },
        { id: 3, category: "Application", name: "UnderReview", key: "APPLICATION_UNDER_REVIEW", sortOrder: 3, isActive: true },
        { id: 4, category: "Application", name: "DocumentsRequired", key: "APPLICATION_DOCUMENTS_REQUIRED", sortOrder: 4, isActive: true },
        { id: 5, category: "Application", name: "Approved", key: "APPLICATION_APPROVED", sortOrder: 5, isActive: true },
        { id: 6, category: "Application", name: "Rejected", key: "APPLICATION_REJECTED", sortOrder: 6, isActive: true },
        { id: 7, category: "Application", name: "Cancelled", key: "APPLICATION_CANCELLED", sortOrder: 7, isActive: true },
        { id: 8, category: "Guarantor", name: "Pending", key: "GUARANTOR_PENDING", sortOrder: 1, isActive: true },
        { id: 9, category: "Guarantor", name: "Verified", key: "GUARANTOR_VERIFIED", sortOrder: 2, isActive: true },
        { id: 10, category: "Guarantor", name: "Rejected", key: "GUARANTOR_REJECTED", sortOrder: 3, isActive: true },
        { id: 11, category: "Approval", name: "Pending", key: "APPROVAL_PENDING", sortOrder: 1, isActive: true },
        { id: 12, category: "Approval", name: "Approved", key: "APPROVAL_APPROVED", sortOrder: 2, isActive: true },
        { id: 13, category: "Approval", name: "Rejected", key: "APPROVAL_REJECTED", sortOrder: 3, isActive: true },
        { id: 14, category: "Loan", name: "Approved", key: "LOAN_APPROVED", sortOrder: 1, isActive: true },
        { id: 15, category: "Loan", name: "Disbursed", key: "LOAN_DISBURSED", sortOrder: 2, isActive: true },
        { id: 16, category: "Loan", name: "Active", key: "LOAN_ACTIVE", sortOrder: 3, isActive: true },
        { id: 17, category: "Loan", name: "Closed", key: "LOAN_CLOSED", sortOrder: 4, isActive: true },
        { id: 18, category: "Loan", name: "Defaulted", key: "LOAN_DEFAULTED", sortOrder: 5, isActive: true },
        { id: 19, category: "RepaymentSchedule", name: "Pending", key: "SCHEDULE_PENDING", sortOrder: 1, isActive: true },
        { id: 20, category: "RepaymentSchedule", name: "PartiallyPaid", key: "SCHEDULE_PARTIALLY_PAID", sortOrder: 2, isActive: true },
        { id: 21, category: "RepaymentSchedule", name: "Paid", key: "SCHEDULE_PAID", sortOrder: 3, isActive: true },
        { id: 22, category: "RepaymentSchedule", name: "Overdue", key: "SCHEDULE_OVERDUE", sortOrder: 4, isActive: true },
        { id: 23, category: "Repayment", name: "Pending", key: "REPAYMENT_PENDING", sortOrder: 1, isActive: true },
        { id: 24, category: "Repayment", name: "Completed", key: "REPAYMENT_COMPLETED", sortOrder: 2, isActive: true },
        { id: 25, category: "Repayment", name: "Failed", key: "REPAYMENT_FAILED", sortOrder: 3, isActive: true },
        { id: 26, category: "Repayment", name: "Reversed", key: "REPAYMENT_REVERSED", sortOrder: 4, isActive: true },
        { id: 27, category: "LoanDocument", name: "Pending", key: "DOCUMENT_PENDING", sortOrder: 1, isActive: true },
        { id: 28, category: "LoanDocument", name: "Verified", key: "DOCUMENT_VERIFIED", sortOrder: 2, isActive: true },
        { id: 29, category: "LoanDocument", name: "Rejected", key: "DOCUMENT_REJECTED", sortOrder: 3, isActive: true },
        { id: 1027, category: "RepaymentSchedule", name: "Due", key: "SCHEDULE_DUE", sortOrder: 5, isActive: true }
    ];

    // Exact loan products already hardcoded in src/components/landing/LoanTypesSection.jsx
    const loanTypes = [
        {
            id: 1,
            name: "Personal Loan",
            code: "PERS_LOAN",
            description: "Flexible, fast personal financing designed to cover education, medical needs, travel, or unexpected personal expenditures.",
            interestRate: 14.5,
            minAmount: 50000,
            maxAmount: 1500000,
            minTermMonths: 6,
            maxTermMonths: 48,
            requiresGuarantor: false,
            isActive: true
        },
        {
            id: 2,
            name: "Auto & Vehicle Loan",
            code: "AUTO_LOAN",
            description: "Turn your automotive dreams into reality with low financing rates for brand-new and certified pre-owned passenger vehicles.",
            interestRate: 11.75,
            minAmount: 200000,
            maxAmount: 6000000,
            minTermMonths: 12,
            maxTermMonths: 60,
            requiresGuarantor: true,
            isActive: true
        },
        {
            id: 3,
            name: "SME Commercial Business Loan",
            code: "BIZ_LOAN",
            description: "Empower commercial enterprise operations, inventory replenishment, machinery purchase, and strategic expansion.",
            interestRate: 10.5,
            minAmount: 500000,
            maxAmount: 15000000,
            minTermMonths: 12,
            maxTermMonths: 84,
            requiresGuarantor: true,
            isActive: true
        },
        {
            id: 4,
            name: "Home Mortgage Loan",
            code: "HOME_LOAN",
            description: "Long-term home purchase, residential property acquisition, construction, or structural remodeling with comfortable terms.",
            interestRate: 8.75,
            minAmount: 1000000,
            maxAmount: 30000000,
            minTermMonths: 24,
            maxTermMonths: 240,
            requiresGuarantor: true,
            isActive: true
        }
    ];

    const permissions = makePermissions();
    const menus = makeMenus();

    const roleMenus = [];
    let rmId = 1;
    Object.entries(ROLE_MENU_KEYS).forEach(([roleIdStr, keys]) => {
        const roleId = Number(roleIdStr);
        const list = keys === "ALL" ? menus : menus.filter((m) => keys.includes(m.key));
        list.forEach((m) => {
            roleMenus.push({ id: rmId++, roleId, menuId: m.id, menuName: m.name, menuKey: m.key, roleName: roles.find((r) => r.id === roleId)?.name || "" });
        });
    });

    const rolePermissions = [];
    let rpId = 1;
    Object.entries(ROLE_PERMISSION_KEYS).forEach(([roleIdStr, keys]) => {
        const roleId = Number(roleIdStr);
        const list = keys === "ALL" ? permissions : permissions.filter((p) => keys.includes(p.key));
        list.forEach((p) => {
            rolePermissions.push({ id: rpId++, roleId, permissionId: p.id, permissionKey: p.key, permissionName: p.name, roleName: roles.find((r) => r.id === roleId)?.name || "" });
        });
    });

    const applications = [
        {
            id: 101,
            applicationNumber: "APP-2026-0101",
            applicantUserId: 9004,
            applicantName: "Demo Customer",
            applicantEmail: "customer@lms.demo",
            loanTypeId: 1,
            loanTypeName: "Personal Loan",
            requiresGuarantor: false,
            hasVerifiedGuarantor: false,
            requestedAmount: 500000,
            requestedTermMonths: 24,
            interestRate: 14.5,
            purpose: "Medical expenses and home equipment upgrade",
            statusId: 5,
            statusKey: "APPLICATION_APPROVED",
            statusName: "Approved",
            assignedToUserId: 9003,
            assignedToUserName: "Demo Loan Officer",
            assignedOfficerName: "Demo Loan Officer",
            isDisbursed: true,
            remarks: "Verified income statements and strong credit history.",
            createdAt: isoDaysAgo(70),
            updatedAt: isoDaysAgo(62)
        },
        {
            id: 102,
            applicationNumber: "APP-2026-0102",
            applicantUserId: 9004,
            applicantName: "Demo Customer",
            applicantEmail: "customer@lms.demo",
            loanTypeId: 2,
            loanTypeName: "Auto & Vehicle Loan",
            requiresGuarantor: true,
            hasVerifiedGuarantor: true,
            requestedAmount: 1800000,
            requestedTermMonths: 36,
            interestRate: 11.75,
            purpose: "Purchase certified pre-owned sedan",
            statusId: 3,
            statusKey: "APPLICATION_UNDER_REVIEW",
            statusName: "UnderReview",
            assignedToUserId: 9003,
            assignedToUserName: "Demo Loan Officer",
            assignedOfficerName: "Demo Loan Officer",
            isDisbursed: false,
            remarks: "Guarantor verified; awaiting final Head Manager approval.",
            createdAt: isoDaysAgo(18),
            updatedAt: isoDaysAgo(5)
        },
        {
            id: 103,
            applicationNumber: "APP-2026-0103",
            applicantUserId: 9005,
            applicantName: "Sara Malik",
            applicantEmail: "sara.malik@lms.internal",
            loanTypeId: 3,
            loanTypeName: "SME Commercial Business Loan",
            requiresGuarantor: true,
            hasVerifiedGuarantor: true,
            requestedAmount: 2500000,
            requestedTermMonths: 36,
            interestRate: 10.5,
            purpose: "Bakery chain expansion and commercial ovens",
            statusId: 5,
            statusKey: "APPLICATION_APPROVED",
            statusName: "Approved",
            assignedToUserId: 9010,
            assignedToUserName: "Bilal Siddiqui",
            assignedOfficerName: "Bilal Siddiqui",
            isDisbursed: true,
            remarks: "Strong commercial cash flow confirmed.",
            createdAt: isoDaysAgo(95),
            updatedAt: isoDaysAgo(85)
        },
        {
            id: 104,
            applicationNumber: "APP-2026-0104",
            applicantUserId: 9005,
            applicantName: "Sara Malik",
            applicantEmail: "sara.malik@lms.internal",
            loanTypeId: 4,
            loanTypeName: "Home Mortgage Loan",
            requiresGuarantor: true,
            hasVerifiedGuarantor: false,
            requestedAmount: 4500000,
            requestedTermMonths: 120,
            interestRate: 8.75,
            purpose: "Residential townhouse purchase",
            statusId: 2,
            statusKey: "APPLICATION_SUBMITTED",
            statusName: "Submitted",
            assignedToUserId: null,
            assignedToUserName: null,
            assignedOfficerName: null,
            isDisbursed: false,
            remarks: "Awaiting officer assignment.",
            createdAt: isoDaysAgo(4),
            updatedAt: isoDaysAgo(4)
        },
        {
            id: 105,
            applicationNumber: "APP-2026-0105",
            applicantUserId: 9005,
            applicantName: "Sara Malik",
            applicantEmail: "sara.malik@lms.internal",
            loanTypeId: 1,
            loanTypeName: "Personal Loan",
            requiresGuarantor: false,
            hasVerifiedGuarantor: false,
            requestedAmount: 300000,
            requestedTermMonths: 12,
            interestRate: 14.5,
            purpose: "Short-term travel financing",
            statusId: 6,
            statusKey: "APPLICATION_REJECTED",
            statusName: "Rejected",
            assignedToUserId: 9010,
            assignedToUserName: "Bilal Siddiqui",
            assignedOfficerName: "Bilal Siddiqui",
            isDisbursed: false,
            remarks: "Debt-to-income ratio exceeded policy ceiling.",
            createdAt: isoDaysAgo(40),
            updatedAt: isoDaysAgo(32)
        },
        {
            id: 106,
            applicationNumber: "APP-2026-0106",
            applicantUserId: 9004,
            applicantName: "Demo Customer",
            applicantEmail: "customer@lms.demo",
            loanTypeId: 3,
            loanTypeName: "SME Commercial Business Loan",
            requiresGuarantor: true,
            hasVerifiedGuarantor: false,
            requestedAmount: 900000,
            requestedTermMonths: 24,
            interestRate: 10.5,
            purpose: "Working capital for freelance software studio",
            statusId: 4,
            statusKey: "APPLICATION_DOCUMENTS_REQUIRED",
            statusName: "DocumentsRequired",
            assignedToUserId: 9003,
            assignedToUserName: "Demo Loan Officer",
            assignedOfficerName: "Demo Loan Officer",
            isDisbursed: false,
            remarks: "Please upload latest 6-month bank statement.",
            createdAt: isoDaysAgo(9),
            updatedAt: isoDaysAgo(6)
        }
    ];

    const documents = [
        {
            id: 201,
            loanApplicationId: 101,
            applicationNumber: "APP-2026-0101",
            documentType: "CNIC Front & Back",
            fileName: "demo_customer_cnic.pdf",
            contentType: "application/pdf",
            fileSize: 245760,
            statusId: 28,
            statusKey: "DOCUMENT_VERIFIED",
            statusName: "Verified",
            isVerified: true,
            verifiedByUserId: 9003,
            verifiedAt: isoDaysAgo(65),
            verificationRemarks: "Clear scan matching applicant profile.",
            createdAt: isoDaysAgo(69)
        },
        {
            id: 202,
            loanApplicationId: 102,
            applicationNumber: "APP-2026-0102",
            documentType: "Salary Slip (Last 3 Months)",
            fileName: "salary_slips_2026.pdf",
            contentType: "application/pdf",
            fileSize: 512000,
            statusId: 27,
            statusKey: "DOCUMENT_PENDING",
            statusName: "Pending",
            isVerified: false,
            createdAt: isoDaysAgo(16)
        },
        {
            id: 203,
            loanApplicationId: 103,
            applicationNumber: "APP-2026-0103",
            documentType: "Business Registration Certificate",
            fileName: "sara_bakery_ntn.pdf",
            contentType: "application/pdf",
            fileSize: 318000,
            statusId: 28,
            statusKey: "DOCUMENT_VERIFIED",
            statusName: "Verified",
            isVerified: true,
            verifiedByUserId: 9010,
            verifiedAt: isoDaysAgo(88),
            verificationRemarks: "NTN verified.",
            createdAt: isoDaysAgo(93)
        },
        {
            id: 204,
            loanApplicationId: 106,
            applicationNumber: "APP-2026-0106",
            documentType: "Bank Statement",
            fileName: "bank_statement_partial.pdf",
            contentType: "application/pdf",
            fileSize: 184320,
            statusId: 29,
            statusKey: "DOCUMENT_REJECTED",
            statusName: "Rejected",
            isVerified: false,
            rejectedByUserId: 9003,
            rejectedAt: isoDaysAgo(6),
            rejectionRemarks: "Missing last 2 months; please re-upload complete 6-month statement.",
            createdAt: isoDaysAgo(8)
        }
    ];

    const guarantors = [
        {
            id: 301,
            loanApplicationId: 102,
            applicationNumber: "APP-2026-0102",
            fullName: "Imran Qureshi",
            nationalIdNumber: "42101-7654321-1",
            phoneNumber: "0301-4449911",
            email: "imran.q@example.demo",
            relationship: "Brother",
            address: "Gulshan-e-Iqbal, Karachi",
            statusId: 9,
            statusKey: "GUARANTOR_VERIFIED",
            statusName: "Verified",
            isVerified: true,
            verifiedByUserId: 9003,
            verifiedAt: isoDaysAgo(10),
            createdAt: isoDaysAgo(17)
        },
        {
            id: 302,
            loanApplicationId: 103,
            applicationNumber: "APP-2026-0103",
            fullName: "Kamran Malik",
            nationalIdNumber: "35202-1122334-5",
            phoneNumber: "0322-8887766",
            email: "kamran.m@example.demo",
            relationship: "Business Partner",
            address: "Model Town, Lahore",
            statusId: 9,
            statusKey: "GUARANTOR_VERIFIED",
            statusName: "Verified",
            isVerified: true,
            verifiedByUserId: 9010,
            verifiedAt: isoDaysAgo(87),
            createdAt: isoDaysAgo(92)
        },
        {
            id: 303,
            loanApplicationId: 106,
            applicationNumber: "APP-2026-0106",
            fullName: "Tariq Mahmood",
            nationalIdNumber: "61101-9988776-3",
            phoneNumber: "0345-2223344",
            email: "tariq.m@example.demo",
            relationship: "Colleague",
            address: "F-10 Markaz, Islamabad",
            statusId: 8,
            statusKey: "GUARANTOR_PENDING",
            statusName: "Pending",
            isVerified: false,
            createdAt: isoDaysAgo(8)
        }
    ];

    const loans = [
        {
            id: 401,
            loanNumber: "LN-2026-0001",
            loanApplicationId: 101,
            borrowerId: 9004,
            customerId: 9004,
            borrowerName: "Demo Customer",
            customerName: "Demo Customer",
            borrowerEmail: "customer@lms.demo",
            loanTypeId: 1,
            loanTypeName: "Personal Loan",
            assignedOfficerName: "Demo Loan Officer",
            assignedToUserId: 9003,
            principalAmount: 500000,
            interestRate: 14.5,
            termMonths: 24,
            monthlyInstallment: 24124.71,
            totalInterestAmount: 78993.04,
            totalPayableAmount: 578993.04,
            paidAmount: 48249.42,
            outstandingBalance: 530743.62,
            statusId: 16,
            statusKey: "LOAN_ACTIVE",
            statusName: "Active",
            disbursedAt: isoDaysAgo(62),
            createdAt: isoDaysAgo(62)
        },
        {
            id: 402,
            loanNumber: "LN-2026-0002",
            loanApplicationId: 103,
            borrowerId: 9005,
            customerId: 9005,
            borrowerName: "Sara Malik",
            customerName: "Sara Malik",
            borrowerEmail: "sara.malik@lms.internal",
            loanTypeId: 3,
            loanTypeName: "SME Commercial Business Loan",
            assignedOfficerName: "Bilal Siddiqui",
            assignedToUserId: 9010,
            principalAmount: 2500000,
            interestRate: 10.5,
            termMonths: 36,
            monthlyInstallment: 81256.11,
            totalInterestAmount: 425219.96,
            totalPayableAmount: 2925219.96,
            paidAmount: 162512.22,
            outstandingBalance: 2762707.74,
            statusId: 16,
            statusKey: "LOAN_ACTIVE",
            statusName: "Active",
            disbursedAt: isoDaysAgo(85),
            createdAt: isoDaysAgo(85)
        }
    ];

    const schedules = [
        // Loan 401 (Demo Customer)
        { id: 501, loanId: 401, loanNumber: "LN-2026-0001", installmentNumber: 1, dueDate: isoDaysAgo(32), principalAmount: 18083.04, interestAmount: 6041.67, totalDue: 24124.71, paidAmount: 24124.71, remainingAmount: 0, remainingDue: 0, statusId: 21, statusKey: "SCHEDULE_PAID", statusName: "Paid" },
        { id: 502, loanId: 401, loanNumber: "LN-2026-0001", installmentNumber: 2, dueDate: isoDaysAgo(2), principalAmount: 18301.55, interestAmount: 5823.16, totalDue: 24124.71, paidAmount: 24124.71, remainingAmount: 0, remainingDue: 0, statusId: 21, statusKey: "SCHEDULE_PAID", statusName: "Paid" },
        { id: 503, loanId: 401, loanNumber: "LN-2026-0001", installmentNumber: 3, dueDate: isoMonthsFromNow(1, -2), principalAmount: 18522.69, interestAmount: 5602.02, totalDue: 24124.71, paidAmount: 0, remainingAmount: 24124.71, remainingDue: 24124.71, statusId: 19, statusKey: "SCHEDULE_PENDING", statusName: "Pending" },
        { id: 504, loanId: 401, loanNumber: "LN-2026-0001", installmentNumber: 4, dueDate: isoMonthsFromNow(2, -2), principalAmount: 18746.51, interestAmount: 5378.20, totalDue: 24124.71, paidAmount: 0, remainingAmount: 24124.71, remainingDue: 24124.71, statusId: 19, statusKey: "SCHEDULE_PENDING", statusName: "Pending" },

        // Loan 402 (Sara Malik) - includes an overdue installment for Manager/Officer/Admin demo
        { id: 511, loanId: 402, loanNumber: "LN-2026-0002", installmentNumber: 1, dueDate: isoDaysAgo(55), principalAmount: 59381.11, interestAmount: 21875.00, totalDue: 81256.11, paidAmount: 81256.11, remainingAmount: 0, remainingDue: 0, statusId: 21, statusKey: "SCHEDULE_PAID", statusName: "Paid" },
        { id: 512, loanId: 402, loanNumber: "LN-2026-0002", installmentNumber: 2, dueDate: isoDaysAgo(25), principalAmount: 59900.70, interestAmount: 21355.41, totalDue: 81256.11, paidAmount: 81256.11, remainingAmount: 0, remainingDue: 0, statusId: 21, statusKey: "SCHEDULE_PAID", statusName: "Paid" },
        { id: 513, loanId: 402, loanNumber: "LN-2026-0002", installmentNumber: 3, dueDate: isoDaysAgo(14), principalAmount: 60424.83, interestAmount: 20831.28, totalDue: 81256.11, paidAmount: 0, remainingAmount: 81256.11, remainingDue: 81256.11, statusId: 22, statusKey: "SCHEDULE_OVERDUE", statusName: "Overdue" },
        { id: 514, loanId: 402, loanNumber: "LN-2026-0002", installmentNumber: 4, dueDate: isoMonthsFromNow(1, -14), principalAmount: 60953.55, interestAmount: 20302.56, totalDue: 81256.11, paidAmount: 0, remainingAmount: 81256.11, remainingDue: 81256.11, statusId: 19, statusKey: "SCHEDULE_PENDING", statusName: "Pending" }
    ];

    const repayments = [
        {
            id: 601,
            loanId: 401,
            loanNumber: "LN-2026-0001",
            repaymentScheduleId: 501,
            installmentNumber: 1,
            payerUserId: 9004,
            payerName: "Demo Customer",
            customerName: "Demo Customer",
            amount: 24124.71,
            principalAllocated: 18083.04,
            interestAllocated: 6041.67,
            paymentDate: isoDaysAgo(33),
            paymentMethod: "BankTransfer",
            referenceNumber: "DEMO-TXN-2026-0601",
            statusId: 24,
            statusKey: "REPAYMENT_COMPLETED",
            statusName: "Completed",
            verifiedByUserId: 9002,
            verifiedAt: isoDaysAgo(32),
            remarks: "Verified bank receipt.",
            createdAt: isoDaysAgo(33)
        },
        {
            id: 602,
            loanId: 401,
            loanNumber: "LN-2026-0001",
            repaymentScheduleId: 502,
            installmentNumber: 2,
            payerUserId: 9004,
            payerName: "Demo Customer",
            customerName: "Demo Customer",
            amount: 24124.71,
            principalAllocated: 18301.55,
            interestAllocated: 5823.16,
            paymentDate: isoDaysAgo(3),
            paymentMethod: "Online",
            referenceNumber: "DEMO-TXN-2026-0602",
            statusId: 24,
            statusKey: "REPAYMENT_COMPLETED",
            statusName: "Completed",
            verifiedByUserId: 9002,
            verifiedAt: isoDaysAgo(2),
            remarks: "Auto-reconciled online transfer.",
            createdAt: isoDaysAgo(3)
        },
        {
            id: 603,
            loanId: 401,
            loanNumber: "LN-2026-0001",
            repaymentScheduleId: 503,
            installmentNumber: 3,
            payerUserId: 9004,
            payerName: "Demo Customer",
            customerName: "Demo Customer",
            amount: 24124.71,
            principalAllocated: 0,
            interestAllocated: 0,
            paymentDate: isoDaysAgo(1),
            paymentMethod: "BankTransfer",
            referenceNumber: "DEMO-TXN-2026-0603",
            statusId: 23,
            statusKey: "REPAYMENT_PENDING",
            statusName: "Pending",
            remarks: "Early payment submitted for verification.",
            createdAt: isoDaysAgo(1)
        },
        {
            id: 604,
            loanId: 402,
            loanNumber: "LN-2026-0002",
            repaymentScheduleId: 511,
            installmentNumber: 1,
            payerUserId: 9005,
            payerName: "Sara Malik",
            customerName: "Sara Malik",
            amount: 81256.11,
            principalAllocated: 59381.11,
            interestAllocated: 21875.00,
            paymentDate: isoDaysAgo(56),
            paymentMethod: "Cheque",
            referenceNumber: "DEMO-TXN-2026-0604",
            statusId: 24,
            statusKey: "REPAYMENT_COMPLETED",
            statusName: "Completed",
            verifiedByUserId: 9001,
            verifiedAt: isoDaysAgo(55),
            remarks: "Cheque cleared.",
            createdAt: isoDaysAgo(56)
        },
        {
            id: 605,
            loanId: 402,
            loanNumber: "LN-2026-0002",
            repaymentScheduleId: 512,
            installmentNumber: 2,
            payerUserId: 9005,
            payerName: "Sara Malik",
            customerName: "Sara Malik",
            amount: 81256.11,
            principalAllocated: 59900.70,
            interestAllocated: 21355.41,
            paymentDate: isoDaysAgo(26),
            paymentMethod: "BankTransfer",
            referenceNumber: "DEMO-TXN-2026-0605",
            statusId: 24,
            statusKey: "REPAYMENT_COMPLETED",
            statusName: "Completed",
            verifiedByUserId: 9002,
            verifiedAt: isoDaysAgo(25),
            remarks: "Verified by Head Manager.",
            createdAt: isoDaysAgo(26)
        }
    ];

    const latePaymentPolicies = [
        {
            id: 1,
            policyName: "Default 7-Day Grace Policy",
            gracePeriodDays: 7,
            initialPenaltyPercentage: 2.0,
            monthlyPenaltyPercentage: 0.5,
            initialPenaltyFrequency: "OncePerInstallment",
            monthlyPenaltyFrequency: "OncePerOverdueMonth",
            isCompounding: false,
            isActive: true,
            effectiveFrom: "2026-01-01T00:00:00.000Z",
            effectiveTo: null,
            createdAt: isoDaysAgo(180)
        }
    ];

    const penalties = [
        {
            id: 701,
            loanId: 402,
            loanNumber: "LN-2026-0002",
            repaymentScheduleId: 513,
            installmentNumber: 3,
            borrowerId: 9005,
            borrowerName: "Sara Malik",
            penaltyType: "InitialPenalty",
            percentageApplied: 2.0,
            baseAmount: 81256.11,
            penaltyAmount: 1625.12,
            waivedAmount: 0,
            outstandingPenaltyAmount: 1625.12,
            status: "Active",
            appliedDate: isoDaysAgo(6),
            reason: "Automatic 2.0% initial penalty applied after 7-day grace period.",
            createdAt: isoDaysAgo(6)
        }
    ];

    const aiConversations = [
        {
            id: 801,
            title: "Welcome to Demo Mode AI Assistant",
            createdAt: isoDaysAgo(1),
            updatedAt: isoDaysAgo(1),
            messages: [
                {
                    id: 8001,
                    role: "assistant",
                    content:
                        "Welcome to **LMS Capital AI Assistant (Demo Preview)**.\n\n" +
                        "Live RAG vector search, Qdrant knowledge retrieval, Groq LLM responses, and real SQL Server tool-calling require **real authenticated credentials**.\n\n" +
                        "In Demo Mode, no messages or user IDs are ever sent to the backend. You can still preview the chat experience here or ask about:\n" +
                        "- Loan repayment policy\n" +
                        "- Active demo loans\n" +
                        "- Loan application workflow\n" +
                        "- Late payment grace period",
                    createdAt: isoDaysAgo(1)
                }
            ]
        }
    ];

    return {
        roles,
        users,
        statuses,
        loanTypes,
        permissions,
        menus,
        roleMenus,
        rolePermissions,
        userMenus: [],
        userPermissions: [],
        applications,
        documents,
        guarantors,
        loans,
        schedules,
        repayments,
        latePaymentPolicies,
        penalties,
        aiConversations,
        nextId: 1000
    };
}

export function loadDemoStore() {
    try {
        const raw = sessionStorage.getItem(DEMO_STORE_KEY);
        if (raw) {
            return JSON.parse(raw);
        }
    } catch {
        // Fallback to fresh seed if storage corrupted
    }
    const fresh = createInitialDemoStore();
    saveDemoStore(fresh);
    return fresh;
}

export function saveDemoStore(store) {
    try {
        sessionStorage.setItem(DEMO_STORE_KEY, JSON.stringify(store));
    } catch {
        // Ignore quota issues in private browsing
    }
}

export function resetDemoStore() {
    try {
        sessionStorage.removeItem(DEMO_STORE_KEY);
    } catch {
        // Ignore storage errors
    }
}
