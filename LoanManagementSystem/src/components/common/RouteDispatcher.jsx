import { useLocation, Navigate } from "react-router-dom";
import Dashboard from "../../pages/Dashboard";
import Roles from "../../pages/Roles";
import Menus from "../../pages/Menus";
import Users from "../../pages/Users";
import UserMenus from "../../pages/UserMenus";
import UserPermissions from "../../pages/UserPermissions";
import Permissions from "../../pages/Permissions";
import RoleMenus from "../../pages/RoleMenus";
import RolePermissions from "../../pages/RolePermissions";
import LoanTypes from "../../pages/LoanTypes";
import LoanApplications from "../../pages/LoanApplications";
import ApplicationAssignments from "../../pages/ApplicationAssignments";
import LoanApprovals from "../../pages/LoanApprovals";
import LoanDocuments from "../../pages/LoanDocuments";
import LoanGuarantors from "../../pages/LoanGuarantors";
import Loans from "../../pages/Loans";
import Repayments from "../../pages/Repayments";
import RepaymentSchedules from "../../pages/RepaymentSchedules";
import Reports from "../../pages/Reports";
import Statuses from "../../pages/Statuses";
import AIAnalysis from "../../pages/AIAnalysis";
import AIReportSummary from "../../pages/AIReportSummary";
import AILoanAssistant from "../../pages/AILoanAssistant";
import AITokenUsage from "../../pages/AITokenUsage";
import LatePaymentPolicies from "../../pages/LatePaymentPolicies";
import OverduePenalties from "../../pages/OverduePenalties";

export default function RouteDispatcher() {
    const location = useLocation();
    const path = (location.pathname || "").toLowerCase().replace(/^\/+|\/+$/g, "");

    // AI Intelligence Routes
    if (path.includes("token-usage") || path.includes("token_usage") || path.includes("tokens")) {
        return <AITokenUsage />;
    }
    if (path.includes("ai-analysis") || path.includes("ai_analysis")) {
        return <AIAnalysis />;
    }
    if (path.includes("report-summary") || path.includes("report_summary") || path.includes("summary")) {
        return <AIReportSummary />;
    }
    if (path.includes("loan-assistant") || path.includes("loan_assistant") || path.includes("assistant")) {
        return <AILoanAssistant />;
    }

    // Dashboard
    if (path === "dashboard" || path === "") {
        return <Dashboard />;
    }

    // Late Payment & Penalty Routes
    if (path.includes("late-payment-polic") || path.includes("late_payment_polic") || path.includes("late-polic")) {
        return <LatePaymentPolicies />;
    }
    if (path.includes("overdue") || path.includes("penalt")) {
        return <OverduePenalties />;
    }

    // Repayment Schedules & Repayments - Dedicated Pages
    if (path.includes("sched") || path.includes("schedule")) {
        return <RepaymentSchedules />;
    }
    if (path.includes("repay") || path.includes("payment")) {
        return <Repayments />;
    }

    // Role Menus & Permissions
    if (path.includes("role-menu") || path.includes("rolemenu") || path.includes("role_menu")) {
        return <RoleMenus />;
    }
    if (path.includes("role-perm") || path.includes("roleperm") || path.includes("role_perm")) {
        return <RolePermissions />;
    }
    if (path.includes("user-menu") || path.includes("usermenu") || path.includes("user_menu")) {
        return <UserMenus />;
    }
    if (path.includes("user-perm") || path.includes("userperm") || path.includes("user_perm")) {
        return <UserPermissions />;
    }

    // Application Assignments - Dedicated Assignment Desk
    if (path.includes("assign")) {
        return <ApplicationAssignments />;
    }

    // Loan Approvals & Credit Decisions - Dedicated Underwriting Desk
    if (path.includes("approv") || path.includes("process") || path.includes("decision")) {
        return <LoanApprovals />;
    }

    // Loan Applications Register
    if (path.includes("app") || path.includes("appl")) {
        return <LoanApplications />;
    }
    if (path.includes("doc")) {
        return <LoanDocuments />;
    }
    if (path.includes("guarant")) {
        return <LoanGuarantors />;
    }
    if (path.includes("type") || path.includes("product")) {
        return <LoanTypes />;
    }

    // Reports
    if (path.includes("report")) {
        return <Reports />;
    }

    // Loans Portfolio
    if (path.includes("loan")) {
        return <Loans />;
    }

    // Core Security & Admin
    if (path.includes("role")) {
        return <Roles />;
    }
    if (path.includes("user")) {
        return <Users />;
    }
    if (path.includes("perm")) {
        return <Permissions />;
    }
    if (path.includes("menu")) {
        return <Menus />;
    }
    if (path.includes("status")) {
        return <Statuses />;
    }
    if (path.includes("setting") || path.includes("admin")) {
        return <Users />;
    }

    // Fallback for any unknown authenticated URL - go to Dashboard, never to landing
    return <Dashboard />;
}
