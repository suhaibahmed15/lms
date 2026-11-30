import { useCallback, useEffect, useState } from "react";
import {
    CheckCircle2,
    XCircle,
    Search,
    RefreshCw,
    ShieldCheck,
    Clock,
    DollarSign,
    AlertCircle,
    FileText,
    Users
} from "lucide-react";

import MainLayout from "../components/layout/MainLayout";
import { Button } from "../components/common";
import ApproveRejectApplicationModal from "../modals/loanApplications/ApproveRejectApplicationModal";

import {
    getAllLoanApplications,
    approveLoanApplication,
    rejectLoanApplication
} from "../services/loanApplicationService";

import { getMyRole } from "../services/roleService";
import { getEffectivePermissionsByUser } from "../services/permissionService";
import { getCurrentUser, getUserId } from "../utils/auth";

const formatAmount = (amount) =>
    Number(amount || 0).toLocaleString("en-PK", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

const getStatusBadge = (statusKey) => {
    switch (statusKey) {
        case "APPLICATION_APPROVED":
            return "bg-emerald-50 text-emerald-700 border border-emerald-200";
        case "APPLICATION_REJECTED":
            return "bg-red-50 text-red-600 border border-red-200";
        case "APPLICATION_UNDER_REVIEW":
            return "bg-pink-100/70 text-pink-700 border border-pink-300";
        case "APPLICATION_SUBMITTED":
        default:
            return "bg-amber-50 text-amber-700 border border-amber-200";
    }
};

export default function LoanApprovals() {
    const user = getCurrentUser();

    const [applications, setApplications] = useState([]);
    const [activeTab, setActiveTab] = useState("pending"); // "pending" | "approved" | "rejected" | "all"

    const [loading, setLoading] = useState(false);
    const [modalLoading, setModalLoading] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [modalError, setModalError] = useState("");

    const [search, setSearch] = useState("");
    const [pageNumber, setPageNumber] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [totalPages, setTotalPages] = useState(0);

    const [canApprove, setCanApprove] = useState(false);
    const [canReject, setCanReject] = useState(false);

    // Modal state
    const [isDecisionOpen, setIsDecisionOpen] = useState(false);
    const [decisionType, setDecisionType] = useState("approve");
    const [selectedApplication, setSelectedApplication] = useState(null);

    // Load permissions
    const loadPermissions = useCallback(async () => {
        try {
            const userId = getUserId();
            if (!userId) return;

            const [roleRes, permRes] = await Promise.all([
                getMyRole().catch(() => null),
                getEffectivePermissionsByUser(userId).catch(() => [])
            ]);

            const roleKey = (roleRes?.data?.key || roleRes?.key || "").toUpperCase();
            const isAdmin = roleKey === "ADMIN";
            const isManager = roleKey === "MANAGER";
            const perms = Array.isArray(permRes?.data) ? permRes.data : Array.isArray(permRes) ? permRes : [];
            const permKeys = perms.map((p) => p.key?.toUpperCase());

            setCanApprove(
                isAdmin ||
                isManager ||
                permKeys.includes("LOAN_APPLICATION_APPROVE")
            );

            setCanReject(
                isAdmin ||
                isManager ||
                permKeys.includes("LOAN_APPLICATION_REJECT")
            );
        } catch {
            // Ignore
        }
    }, []);

    // Load loan applications
    const fetchApplications = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const response = await getAllLoanApplications({
                pageNumber,
                pageSize,
                search: search.trim() || undefined,
                sortBy: "SubmittedAt",
                sortDirection: "desc"
            });

            const records = Array.isArray(response?.data)
                ? response.data
                : Array.isArray(response)
                    ? response
                    : [];

            setApplications(records);
            setTotalRecords(response?.totalRecords ?? records.length);
            setTotalPages(response?.totalPages ?? 0);
        } catch (err) {
            setError(err.response?.data?.message || "Unable to load applications for underwriting.");
            setApplications([]);
            setTotalRecords(0);
            setTotalPages(0);
        } finally {
            setLoading(false);
        }
    }, [pageNumber, pageSize, search]);

    useEffect(() => {
        loadPermissions();
    }, [loadPermissions]);

    useEffect(() => {
        fetchApplications();
    }, [fetchApplications]);

    // Segment applications
    const pendingApps = applications.filter((app) => app.statusKey === "APPLICATION_UNDER_REVIEW" || app.statusKey === "APPLICATION_SUBMITTED");
    const approvedApps = applications.filter((app) => app.statusKey === "APPLICATION_APPROVED" || app.statusKey === "APPLICATION_DISBURSED");
    const rejectedApps = applications.filter((app) => app.statusKey === "APPLICATION_REJECTED");

    const displayedApplications = activeTab === "pending"
        ? pendingApps
        : activeTab === "approved"
            ? approvedApps
            : activeTab === "rejected"
                ? rejectedApps
                : applications;

    // Open decision modal
    const handleDecision = (application, type) => {
        setSelectedApplication(application);
        setDecisionType(type);
        setModalError("");
        setIsDecisionOpen(true);
    };

    // Submit decision
    const handleDecisionSubmit = async (data) => {
        try {
            setModalLoading(true);
            setModalError("");
            setError("");
            setSuccess("");

            if (decisionType === "approve") {
                await approveLoanApplication(selectedApplication.id, data);
                setSuccess(`Loan Application #${selectedApplication.applicationNumber} approved successfully.`);
            } else {
                await rejectLoanApplication(selectedApplication.id, data);
                setSuccess(`Loan Application #${selectedApplication.applicationNumber} has been rejected.`);
            }

            setIsDecisionOpen(false);
            setSelectedApplication(null);
            await fetchApplications();
        } catch (err) {
            setModalError(err.response?.data?.message || "Credit decision failed.");
        } finally {
            setModalLoading(false);
        }
    };

    return (
        <MainLayout user={user}>
            <div className="space-y-6">
                {/* Header */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 flex items-center gap-2">
                            <span>Loan Approvals</span>
                            <span className="rounded-full bg-pink-100 px-2.5 py-0.5 text-xs font-semibold text-pink-700">
                                Underwriting Desk
                            </span>
                        </h1>
                        <p className="mt-1 text-sm text-zinc-500">
                            Evaluate risk, inspect verification files, and issue final credit approvals or rejections.
                        </p>
                    </div>

                    <Button
                        variant="secondary"
                        size="sm"
                        icon={RefreshCw}
                        onClick={fetchApplications}
                        loading={loading}
                    >
                        Refresh
                    </Button>
                </div>

                {error && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
                        {error}
                    </div>
                )}

                {success && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                        {success}
                    </div>
                )}

                {/* Summary Metrics */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="rounded-2xl border border-pink-100 bg-gradient-to-br from-white to-pink-50/40 p-5 shadow-sm">
                        <div className="flex items-center justify-between text-pink-600">
                            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Awaiting Decision</span>
                            <Clock size={20} />
                        </div>
                        <p className="mt-2 text-2xl font-bold text-pink-600">
                            {pendingApps.length}
                        </p>
                        <p className="mt-1 text-xs text-zinc-500">
                            Reviewed applications pending approval
                        </p>
                    </div>

                    <div className="rounded-2xl border border-pink-100 bg-gradient-to-br from-white to-pink-50/40 p-5 shadow-sm">
                        <div className="flex items-center justify-between text-emerald-600">
                            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Approved Facilities</span>
                            <CheckCircle2 size={20} />
                        </div>
                        <p className="mt-2 text-2xl font-bold text-emerald-700">
                            {approvedApps.length}
                        </p>
                        <p className="mt-1 text-xs text-zinc-500">
                            Sanctioned for disbursement
                        </p>
                    </div>

                    <div className="rounded-2xl border border-pink-100 bg-gradient-to-br from-white to-pink-50/40 p-5 shadow-sm">
                        <div className="flex items-center justify-between text-rose-600">
                            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Rejected Applications</span>
                            <XCircle size={20} />
                        </div>
                        <p className="mt-2 text-2xl font-bold text-zinc-900">
                            {rejectedApps.length}
                        </p>
                        <p className="mt-1 text-xs text-zinc-500">
                            Declined after underwriting
                        </p>
                    </div>
                </div>

                {/* Filter Tabs & Table */}
                <div className="overflow-hidden rounded-2xl border border-pink-100 bg-white shadow-xl shadow-pink-500/5">
                    {/* Tabs */}
                    <div className="flex flex-col gap-3 border-b border-pink-100 p-4 sm:flex-row sm:items-center sm:justify-between bg-pink-50/20">
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setActiveTab("pending")}
                                className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                                    activeTab === "pending"
                                        ? "bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-md shadow-pink-500/20"
                                        : "text-zinc-600 hover:bg-pink-100/60"
                                }`}
                            >
                                Pending Decision ({pendingApps.length})
                            </button>

                            <button
                                type="button"
                                onClick={() => setActiveTab("approved")}
                                className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                                    activeTab === "approved"
                                        ? "bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-md shadow-pink-500/20"
                                        : "text-zinc-600 hover:bg-pink-100/60"
                                }`}
                            >
                                Approved Loans ({approvedApps.length})
                            </button>

                            <button
                                type="button"
                                onClick={() => setActiveTab("rejected")}
                                className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                                    activeTab === "rejected"
                                        ? "bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-md shadow-pink-500/20"
                                        : "text-zinc-600 hover:bg-pink-100/60"
                                }`}
                            >
                                Rejected Loans ({rejectedApps.length})
                            </button>

                            <button
                                type="button"
                                onClick={() => setActiveTab("all")}
                                className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                                    activeTab === "all"
                                        ? "bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-md shadow-pink-500/20"
                                        : "text-zinc-600 hover:bg-pink-100/60"
                                }`}
                            >
                                All ({applications.length})
                            </button>
                        </div>

                        <div className="relative w-full sm:max-w-xs">
                            <Search
                                size={16}
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
                            />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search applicant or app #..."
                                className="w-full rounded-xl border border-pink-200 bg-white py-1.5 pl-9 pr-4 text-xs text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-pink-500 focus:ring-2 focus:ring-pink-500/10"
                            />
                        </div>
                    </div>

                    {/* Table */}
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-pink-100 bg-pink-50/50 text-[11px] font-bold uppercase tracking-wider text-pink-900/70">
                                <tr>
                                    <th className="px-5 py-3.5">Application #</th>
                                    <th className="px-5 py-3.5">Applicant Name</th>
                                    <th className="px-5 py-3.5">Facility Type</th>
                                    <th className="px-5 py-3.5">Sanction (PKR)</th>
                                    <th className="px-5 py-3.5">Term</th>
                                    <th className="px-5 py-3.5">Verification</th>
                                    <th className="px-5 py-3.5">Officer</th>
                                    <th className="px-5 py-3.5 text-right">Underwriting Decision</th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-pink-100/60">
                                {loading ? (
                                    <tr>
                                        <td colSpan={8} className="py-12 text-center text-zinc-500">
                                            Loading applications...
                                        </td>
                                    </tr>
                                ) : displayedApplications.length === 0 ? (
                                    <tr>
                                        <td colSpan={8} className="py-12 text-center text-zinc-500">
                                            {activeTab === "pending"
                                                ? "No loan applications currently awaiting underwriting decision."
                                                : "No applications found."}
                                        </td>
                                    </tr>
                                ) : (
                                    displayedApplications.map((app) => {
                                        const isPendingDecision = app.statusKey === "APPLICATION_UNDER_REVIEW" || app.statusKey === "APPLICATION_SUBMITTED";

                                        return (
                                            <tr key={app.id} className="hover:bg-pink-50/30 transition">
                                                <td className="px-5 py-3.5 font-bold font-mono text-zinc-900">
                                                    {app.applicationNumber}
                                                    <span className="block text-[11px] font-normal text-zinc-400">
                                                        {app.submittedAt ? new Date(app.submittedAt).toLocaleDateString() : ""}
                                                    </span>
                                                </td>

                                                <td className="px-5 py-3.5 font-medium text-zinc-900">
                                                    {app.applicantName || app.customerName || "Applicant"}
                                                </td>

                                                <td className="px-5 py-3.5 text-zinc-600">
                                                    {app.loanTypeName || "Loan Facility"}
                                                </td>

                                                <td className="px-5 py-3.5 font-bold font-mono text-zinc-900">
                                                    PKR {formatAmount(app.amount)}
                                                </td>

                                                <td className="px-5 py-3.5 text-zinc-600">
                                                    {app.termMonths} mos
                                                </td>

                                                <td className="px-5 py-3.5">
                                                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                                        app.hasVerifiedGuarantor
                                                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                                            : app.requiresGuarantor
                                                                ? "bg-amber-50 text-amber-700 border border-amber-200"
                                                                : "bg-zinc-100 text-zinc-600 border border-zinc-200"
                                                    }`}>
                                                        {app.hasVerifiedGuarantor ? "Guarantor Verified" : app.requiresGuarantor ? "Guarantor Required" : "Standard"}
                                                    </span>
                                                </td>

                                                <td className="px-5 py-3.5 text-xs text-zinc-600">
                                                    {app.assignedOfficerName || "Unassigned"}
                                                </td>

                                                <td className="px-5 py-3.5 text-right">
                                                    {isPendingDecision ? (
                                                        <div className="flex items-center justify-end gap-2">
                                                            {canApprove && (
                                                                <Button
                                                                    size="sm"
                                                                    variant="primary"
                                                                    icon={CheckCircle2}
                                                                    onClick={() => handleDecision(app, "approve")}
                                                                >
                                                                    Approve
                                                                </Button>
                                                            )}
                                                            {canReject && (
                                                                <Button
                                                                    size="sm"
                                                                    variant="danger"
                                                                    icon={XCircle}
                                                                    onClick={() => handleDecision(app, "reject")}
                                                                >
                                                                    Reject
                                                                </Button>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getStatusBadge(app.statusKey)}`}>
                                                            {app.statusName || app.statusKey}
                                                        </span>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Approve/Reject Modal */}
                <ApproveRejectApplicationModal
                    isOpen={isDecisionOpen}
                    type={decisionType}
                    application={selectedApplication}
                    onClose={() => { if (!modalLoading) setIsDecisionOpen(false); }}
                    onSubmit={handleDecisionSubmit}
                    loading={modalLoading}
                    error={modalError}
                />
            </div>
        </MainLayout>
    );
}
