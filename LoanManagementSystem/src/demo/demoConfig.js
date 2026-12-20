// Public portfolio demo credentials — strictly frontend-only, never valid on the backend API.

export const DEMO_ACCOUNTS = [
    {
        userId: 9001,
        fullName: "Demo Admin",
        email: "admin@lms.demo",
        password: "Admin@123",
        roleId: 1,
        role: "ADMIN",
        roleName: "Admin",
        tagline: "Full system control, users, roles, permissions, loans & reports.",
        accent: "from-pink-600 to-rose-600"
    },
    {
        userId: 9002,
        fullName: "Demo Head Manager",
        email: "manager@lms.demo",
        password: "Manager@123",
        roleId: 2,
        role: "MANAGER",
        roleName: "Head Manager",
        tagline: "Review, assign, approve/reject, disburse & verify repayments.",
        accent: "from-fuchsia-600 to-pink-600"
    },
    {
        userId: 9003,
        fullName: "Demo Loan Officer",
        email: "officer@lms.demo",
        password: "Officer@123",
        roleId: 3,
        role: "OFFICER",
        roleName: "Loan Officer",
        tagline: "Inspect assigned applications, documents, guarantors & loans.",
        accent: "from-rose-500 to-pink-500"
    },
    {
        userId: 9004,
        fullName: "Demo Customer",
        email: "customer@lms.demo",
        password: "Customer@123",
        roleId: 4,
        role: "CUSTOMER",
        roleName: "Customer",
        tagline: "Apply for loans, upload docs, manage guarantors & track payments.",
        accent: "from-pink-500 to-rose-400"
    }
];

export const isDemoEmail = (email) => {
    if (!email || typeof email !== "string") return false;
    const normalized = email.trim().toLowerCase();
    return (
        normalized.endsWith("@lms.demo") ||
        DEMO_ACCOUNTS.some((acc) => acc.email.toLowerCase() === normalized)
    );
};

export const findDemoAccountByEmail = (email) => {
    if (!email) return null;
    const normalized = email.trim().toLowerCase();
    return DEMO_ACCOUNTS.find((acc) => acc.email.toLowerCase() === normalized) || null;
};

export const authenticateDemoCredentials = (email, password) => {
    const account = findDemoAccountByEmail(email);
    if (!account || account.password !== password) {
        return null;
    }
    return account;
};
