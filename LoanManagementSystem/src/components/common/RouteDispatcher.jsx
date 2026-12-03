import { useLocation } from "react-router-dom";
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
import AILoanAssistant from "../../pages/AILoanAssistant";
// import AITokenUsage from "../../pages/AITokenUsage";
import LatePaymentPolicies from "../../pages/LatePaymentPolicies";
import OverduePenalties from "../../pages/OverduePenalties";
import NotFound from "../../pages/NotFound";

const EXACT_ALIAS_ROUTES = {
    "": Dashboard,
    "dashboard": Dashboard,
    "ai-loan-assistant": AILoanAssistant,
    "late-payment-policies": LatePaymentPolicies,
    "overdue-penalties": OverduePenalties,
    "repayment-schedules": RepaymentSchedules,
    "repayments": Repayments,
    "role-menus": RoleMenus,
    "role-permissions": RolePermissions,
    "user-menus": UserMenus,
    "user-permissions": UserPermissions,
    "application-assignments": ApplicationAssignments,
    "loan-approvals": LoanApprovals,
    "loan-applications": LoanApplications,
    "loan-documents": LoanDocuments,
    "loan-guarantors": LoanGuarantors,
    "loan-types": LoanTypes,
    "loans": Loans,
    "reports": Reports,
    "roles": Roles,
    "users": Users,
    "permissions": Permissions,
    "menus": Menus,
    "statuses": Statuses
};

export default function RouteDispatcher() {
    const location = useLocation();
    const path = (location.pathname || "").toLowerCase().replace(/^\/+|\/+$/g, "");

    // Hidden from frontend routing (uncomment to re-enable Token Usage Audit)
    // if (path === "ai-token-usage" || path === "token-usage") {
    //     return <AITokenUsage />;
    // }

    const MatchedComponent = EXACT_ALIAS_ROUTES[path];
    if (MatchedComponent) {
        return <MatchedComponent />;
    }

    return <NotFound />;
}
