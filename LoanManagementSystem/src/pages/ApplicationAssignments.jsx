import { useCallback, useEffect, useState } from "react";
import {
    UserCheck,
    Search,
    RefreshCw,
    UserPlus,
    AlertCircle,
    CheckCircle2,
    Clock,
    Users,
    ChevronLeft,
    ChevronRight,
    ArrowUpDown
} from "lucide-react";

import MainLayout from "../components/layout/MainLayout";
import { Button } from "../components/common";
import AssignApplicationModal from "../modals/loanApplications/AssignApplicationModal";

import {
    getAllLoanApplications,
    assignLoanApplication
} from "../services/loanApplicationService";
import { getAllUsers } from "../services/userService";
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

export default function ApplicationAssignments() {
    const user = getCurrentUser();

    const [applications, setApplications] = useState([]);
    const [officers, setOfficers] = useState([]);
    const [activeTab, setActiveTab] = useState("unassigned"); // "unassigned" | "assigned" | "all"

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

    const [canAssign, setCanAssign] = useState(false);

    // Modal state
    const [isAssignOpen, setIsAssignOpen] = useState(false);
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

            setCanAssign(
                isAdmin ||
                isManager ||
                permKeys.includes("LOAN_APPLICATION_ASSIGN")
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
            setError(err.response?.data?.message || "Unable to load loan applications.");
            setApplications([]);
            setTotalRecords(0);
            setTotalPages(0);
        } finally {
            setLoading(false);
        }
    }, [pageNumber, pageSize, search]);

    // Load loan officers for assignment
    const loadOfficers = useCallback(async () => {
        try {
            const res = await getAllUsers({ pageSize: 100 });
            const userList = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
            const officerUsers = userList.filter((u) => {
                const r = (u.roleKey || u.roleName || "").toUpperCase();
                return r.includes("OFFICER") || r.includes("ADMIN") || r.includes("MANAGER");
            });
            setOfficers(officerUsers);
        } catch {
            setOfficers([]);
        }
    }, []);

    useEffect(() => {
        loadPermissions();
        loadOfficers();
    }, [loadPermissions, loadOfficers]);

    useEffect(() => {
        fetchApplications();
    }, [fetchApplications]);

    // Filter applications based on assignment tab
    const unassignedApps = applications.filter((app) => !app.assignedToUserId && !app.assignedOfficerName);
    const assignedApps = applications.filter((app) => Boolean(app.assignedToUserId || app.assignedOfficerName));

    const displayedApplications = activeTab === "unassigned"
        ? unassignedApps
        : activeTab === "assigned"
            ? assignedApps
            : applications;

    // Handle Assign Button Click
    const handleOpenAssign = (application) => {
        setSelectedApplication(application);
        setModalError("");
        setIsAssignOpen(true);
    };

    // Handle Assignment Submit
    const handleAssignSubmit = async (data) => {
        try {
            setModalLoading(true);
            setModalError("");
            setError("");
            setSuccess("");

            await assignLoanApplication(selectedApplication.id, data);
            setSuccess(`Application #${selectedApplication.applicationNumber} successfully assigned to loan officer.`);
            setIsAssignOpen(false);
            setSelectedApplication(null);
            await fetchApplications();
        } catch (err) {
            setModalError(err.response?.data?.message || "Failed to assign loan application.");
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
                            <span>Application Assignments</span>
                            <span className="rounded-full bg-pink-100 px-2.5 py-0.5 text-xs font-semibold text-pink-700">
                                Officer Distribution
                            </span>
                        </h1>
                        <p className="mt-1 text-sm text-zinc-500">
                            Distribute incoming loan applications to verified loan officers for credit assessment and verification.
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
                        <div className="flex items-center justify-between text-amber-600">
                            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Awaiting Assignment</span>
                            <AlertCircle size={20} />
                        </div>
                        <p className="mt-2 text-2xl font-bold text-amber-600">
                            {unassignedApps.length}
                        </p>
                        <p className="mt-1 text-xs text-zinc-500">
                            Applications needing officer review
                        </p>
                    </div>

                    <div className="rounded-2xl border border-pink-100 bg-gradient-to-br from-white to-pink-50/40 p-5 shadow-sm">
                        <div className="flex items-center justify-between text-pink-600">
                            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Assigned & In Review</span>
                            <UserCheck size={20} />
                        </div>
                        <p className="mt-2 text-2xl font-bold text-pink-600">
                            {assignedApps.length}
                        </p>
                        <p className="mt-1 text-xs text-zinc-500">
                            Assigned to field/credit officers
                        </p>
                    </div>

                    <div className="rounded-2xl border border-pink-100 bg-gradient-to-br from-white to-pink-50/40 p-5 shadow-sm">
                        <div className="flex items-center justify-between text-emerald-600">
                            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Available Officers</span>
                            <Users size={20} />
                        </div>
                        <p className="mt-2 text-2xl font-bold text-zinc-900">
                            {officers.length}
                        </p>
                        <p className="mt-1 text-xs text-zinc-500">
                            Staff members eligible for workload
                        </p>
                    </div>
                </div>

                {/* Assignment Filters & Table */}
                <div className="overflow-hidden rounded-2xl border border-pink-100 bg-white shadow-xl shadow-pink-500/5">
                    {/* Filter Tabs */}
                    <div className="flex flex-col gap-3 border-b border-pink-100 p-4 sm:flex-row sm:items-center sm:justify-between bg-pink-50/20">
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setActiveTab("unassigned")}
                                className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                                    activeTab === "unassigned"
                                        ? "bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-md shadow-pink-500/20"
                                        : "text-zinc-600 hover:bg-pink-100/60"
                                }`}
                            >
                                Unassigned Applications ({unassignedApps.length})
                            </button>

                            <button
                                type="button"
                                onClick={() => setActiveTab("assigned")}
                                className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                                    activeTab === "assigned"
                                        ? "bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-md shadow-pink-500/20"
                                        : "text-zinc-600 hover:bg-pink-100/60"
                                }`}
                            >
                                Assigned to Officers ({assignedApps.length})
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
                                All Applications ({applications.length})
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
                                    <th className="px-5 py-3.5">Loan Type</th>
                                    <th className="px-5 py-3.5">Requested (PKR)</th>
                                    <th className="px-5 py-3.5">Term</th>
                                    <th className="px-5 py-3.5">Status</th>
                                    <th className="px-5 py-3.5">Assigned Officer</th>
                                    <th className="px-5 py-3.5 text-right">Assignment Action</th>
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
                                            {activeTab === "unassigned"
                                                ? "All applications have been assigned to officers."
                                                : "No applications found."}
                                        </td>
                                    </tr>
                                ) : (
                                    displayedApplications.map((app) => {
                                        const isAssigned = Boolean(app.assignedToUserId || app.assignedOfficerName);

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
                                                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${getStatusBadge(app.statusKey)}`}>
                                                        {app.statusName || app.statusKey}
                                                    </span>
                                                </td>

                                                <td className="px-5 py-3.5">
                                                    {isAssigned ? (
                                                        <span className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50 px-2.5 py-0.5 text-xs font-semibold text-pink-700">
                                                            <UserCheck size={13} />
                                                            {app.assignedOfficerName || "Assigned Officer"}
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                                                            <AlertCircle size={13} />
                                                            Unassigned
                                                        </span>
                                                    )}
                                                </td>

                                                <td className="px-5 py-3.5 text-right">
                                                    {canAssign && (
                                                        <Button
                                                            size="sm"
                                                            variant={isAssigned ? "secondary" : "primary"}
                                                            icon={UserPlus}
                                                            onClick={() => handleOpenAssign(app)}
                                                        >
                                                            {isAssigned ? "Reassign" : "Assign Officer"}
                                                        </Button>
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

                {/* Modal */}
                <AssignApplicationModal
                    isOpen={isAssignOpen}
                    application={selectedApplication}
                    officers={officers}
                    onClose={() => { if (!modalLoading) setIsAssignOpen(false); }}
                    onSubmit={handleAssignSubmit}
                    loading={modalLoading}
                    error={modalError}
                />
            </div>
        </MainLayout>
    );
}
