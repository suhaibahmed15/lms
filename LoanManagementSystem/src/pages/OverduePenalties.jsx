import { useCallback, useEffect, useState } from "react";
import {
    AlertTriangle,
    RefreshCw,
    Search,
    Play,
    ShieldAlert,
    CheckCircle2,
    XCircle,
    Eye,
    FileSpreadsheet,
    DollarSign,
    CalendarClock
} from "lucide-react";

import MainLayout from "../components/layout/MainLayout";
import { Button, Input, Modal, Form, Select, Textarea } from "../components/common";
import {
    getOverdueInstallments,
    getLoanPenalties,
    getPenaltySummary,
    getInstallmentPenaltyBreakdown,
    waiveLoanPenalty,
    processPenalties
} from "../services/latePaymentService";
import { getMyRole } from "../services/roleService";
import { getEffectivePermissionsByUser } from "../services/permissionService";
import { getCurrentUser, getUserId } from "../utils/auth";

const formatAmount = (amount) =>
    Number(amount || 0).toLocaleString("en-PK", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

const formatDate = (value) => {
    if (!value) return "—";
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString();
};

export default function OverduePenalties() {
    const currentUser = getCurrentUser();

    const [activeTab, setActiveTab] = useState("overdue");
    const [overdueList, setOverdueList] = useState([]);
    const [penalties, setPenalties] = useState([]);
    const [summary, setSummary] = useState(null);

    const [loading, setLoading] = useState(true);
    const [processing, setProcessing] = useState(false);
    const [waiving, setWaiving] = useState(false);

    const [search, setSearch] = useState("");
    const [penaltyTypeFilter, setPenaltyTypeFilter] = useState("");
    const [penaltyStatusFilter, setPenaltyStatusFilter] = useState("");
    const [asOfDate, setAsOfDate] = useState(new Date().toISOString().slice(0, 10));

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [canWaive, setCanWaive] = useState(false);
    const [canProcess, setCanProcess] = useState(false);
    const [isCustomer, setIsCustomer] = useState(false);

    // Installment Breakdown Modal
    const [isBreakdownOpen, setIsBreakdownOpen] = useState(false);
    const [breakdown, setBreakdown] = useState(null);
    const [breakdownLoading, setBreakdownLoading] = useState(false);

    // Waiver Modal
    const [isWaiveOpen, setIsWaiveOpen] = useState(false);
    const [selectedPenalty, setSelectedPenalty] = useState(null);
    const [waiverReason, setWaiverReason] = useState("");
    const [waiveError, setWaiveError] = useState("");

    const loadPermissions = useCallback(async () => {
        try {
            const userId = getUserId();
            if (!userId) return;

            const [roleRes, permRes] = await Promise.all([
                getMyRole().catch(() => null),
                getEffectivePermissionsByUser(userId).catch(() => [])
            ]);

            const roleKey = (roleRes?.data?.key || roleRes?.key || "").toUpperCase();
            const perms = Array.isArray(permRes?.data)
                ? permRes.data
                : Array.isArray(permRes)
                    ? permRes
                    : [];
            const permKeys = perms.map((p) => p.key?.toUpperCase());

            setIsCustomer(roleKey === "CUSTOMER");
            setCanWaive(
                roleKey === "ADMIN" ||
                roleKey === "MANAGER" ||
                permKeys.includes("PENALTY_WAIVE")
            );
            setCanProcess(
                roleKey === "ADMIN" ||
                permKeys.includes("PENALTY_PROCESS")
            );
        } catch {
            // Ignore
        }
    }, []);

    const fetchAllData = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const [overdueRes, penaltiesRes, summaryRes] = await Promise.all([
                getOverdueInstallments({ search: search.trim() || undefined }),
                getLoanPenalties({
                    search: search.trim() || undefined,
                    penaltyType: penaltyTypeFilter || undefined,
                    status: penaltyStatusFilter || undefined
                }),
                getPenaltySummary()
            ]);

            setOverdueList(Array.isArray(overdueRes?.data) ? overdueRes.data : []);
            setPenalties(Array.isArray(penaltiesRes?.data) ? penaltiesRes.data : []);
            setSummary(summaryRes?.data || null);
        } catch (err) {
            setError(err.response?.data?.message || "Unable to load overdue installments and penalty data.");
        } finally {
            setLoading(false);
        }
    }, [search, penaltyTypeFilter, penaltyStatusFilter]);

    useEffect(() => {
        loadPermissions();
    }, [loadPermissions]);

    useEffect(() => {
        fetchAllData();
    }, [fetchAllData]);

    const handleRunProcessing = async () => {
        try {
            setProcessing(true);
            setError("");
            setSuccess("");

            const res = await processPenalties({
                asOfDate: asOfDate || null
            });
            const data = res?.data;
            setSuccess(
                `Penalty sweep completed (${formatDate(data?.processedDate)}): Evaluated ${data?.installmentsEvaluated ?? 0} installment(s), Initial created: ${data?.initialPenaltiesCreated ?? 0}, Monthly created: ${data?.monthlyPenaltiesCreated ?? 0}, Total added: Rs. ${formatAmount(data?.totalPenaltyAmountCreated)}.`
            );
            await fetchAllData();
        } catch (err) {
            setError(err.response?.data?.message || "Failed to execute penalty processing.");
        } finally {
            setProcessing(false);
        }
    };

    const openBreakdown = async (scheduleId) => {
        try {
            setIsBreakdownOpen(true);
            setBreakdownLoading(true);
            setBreakdown(null);
            const res = await getInstallmentPenaltyBreakdown(scheduleId);
            setBreakdown(res?.data || null);
        } catch (err) {
            setError(err.response?.data?.message || "Unable to load installment penalty breakdown.");
            setIsBreakdownOpen(false);
        } finally {
            setBreakdownLoading(false);
        }
    };

    const openWaiveModal = (penalty) => {
        setSelectedPenalty(penalty);
        setWaiverReason("");
        setWaiveError("");
        setIsWaiveOpen(true);
    };

    const handleWaiveSubmit = async (e) => {
        e.preventDefault();
        if (!selectedPenalty || !waiverReason.trim()) return;

        try {
            setWaiving(true);
            setWaiveError("");
            setSuccess("");
            await waiveLoanPenalty(selectedPenalty.id, {
                waiverReason: waiverReason.trim()
            });
            setIsWaiveOpen(false);
            setSelectedPenalty(null);
            setSuccess(`Penalty #${selectedPenalty.id} (${selectedPenalty.penaltyType}) waived successfully.`);
            await fetchAllData();
        } catch (err) {
            setWaiveError(err.response?.data?.message || "Unable to waive penalty.");
        } finally {
            setWaiving(false);
        }
    };

    return (
        <MainLayout user={currentUser}>
            <div className="space-y-6">
                {/* Header */}
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                    <div className="min-w-0">
                        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 flex flex-wrap items-center gap-2">
                            <span>{isCustomer ? "My Overdue Dues & Penalties" : "Overdue Installments & Penalties"}</span>
                            <span className="inline-flex items-center whitespace-nowrap rounded-full bg-pink-100 px-2.5 py-0.5 text-xs font-semibold text-pink-700">
                                Automated Monitoring
                            </span>
                        </h1>
                        <p className="mt-1 text-sm text-zinc-500">
                            Track grace periods, one-time initial late fees, monthly penalties, waivers, and installment settlement totals.
                        </p>
                    </div>

                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
                        {canProcess && (
                            <>
                                <label className="inline-flex h-10 items-center gap-2 rounded-full border border-pink-200/80 bg-white px-4 shadow-sm shrink-0">
                                    <span className="text-xs font-semibold text-zinc-500 whitespace-nowrap">As of:</span>
                                    <input
                                        type="date"
                                        value={asOfDate}
                                        onChange={(e) => setAsOfDate(e.target.value)}
                                        className="bg-transparent text-xs font-semibold text-zinc-800 focus:outline-none cursor-pointer"
                                    />
                                </label>
                                <Button icon={Play} onClick={handleRunProcessing} loading={processing} loadingText="Processing..." className="whitespace-nowrap">
                                    Run Penalty Sweep
                                </Button>
                            </>
                        )}
                        <Button variant="secondary" icon={RefreshCw} onClick={fetchAllData} loading={loading} className="whitespace-nowrap">
                            Refresh
                        </Button>
                    </div>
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

                {/* Summary KPI Cards */}
                {summary && (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-sm">
                            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-zinc-500">
                                <span>Overdue Installments</span>
                                <CalendarClock size={16} className="text-red-500" />
                            </div>
                            <p className="mt-2 text-2xl font-bold text-zinc-900">
                                {summary.totalOverdueInstallments ?? 0}
                            </p>
                            <p className="mt-1 text-xs text-zinc-500">
                                Unpaid Principal+Int: Rs. {formatAmount(summary.totalRemainingInstallmentAmount)}
                            </p>
                        </div>

                        <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-sm">
                            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-zinc-500">
                                <span>Initial + Monthly Penalties</span>
                                <AlertTriangle size={16} className="text-amber-600" />
                            </div>
                            <p className="mt-2 text-2xl font-bold text-amber-600">
                                Rs. {formatAmount(summary.totalPenaltiesGenerated)}
                            </p>
                            <p className="mt-1 text-xs text-zinc-500">
                                Initial: Rs. {formatAmount(summary.totalInitialPenalties)} | Monthly: Rs. {formatAmount(summary.totalMonthlyPenalties)}
                            </p>
                        </div>

                        <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-sm">
                            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-zinc-500">
                                <span>Penalties Paid / Waived</span>
                                <CheckCircle2 size={16} className="text-emerald-600" />
                            </div>
                            <p className="mt-2 text-2xl font-bold text-emerald-700">
                                Rs. {formatAmount(Number(summary.totalPenaltiesPaid || 0) + Number(summary.totalPenaltiesWaived || 0))}
                            </p>
                            <p className="mt-1 text-xs text-zinc-500">
                                Paid: Rs. {formatAmount(summary.totalPenaltiesPaid)} | Waived: Rs. {formatAmount(summary.totalPenaltiesWaived)}
                            </p>
                        </div>

                        <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-sm">
                            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-zinc-500">
                                <span>Total Receivable w/ Penalties</span>
                                <DollarSign size={16} className="text-pink-600" />
                            </div>
                            <p className="mt-2 text-2xl font-bold text-pink-600">
                                Rs. {formatAmount(summary.totalReceivableWithPenalties)}
                            </p>
                            <p className="mt-1 text-xs text-zinc-500">
                                Outstanding Penalties: Rs. {formatAmount(summary.totalOutstandingPenalties)}
                            </p>
                        </div>
                    </div>
                )}

                {/* Tabs & Filters */}
                <div className="flex flex-col justify-between gap-4 rounded-2xl border border-pink-100 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setActiveTab("overdue")}
                            className={`rounded-xl px-4 py-2 text-sm font-semibold transition cursor-pointer ${
                                activeTab === "overdue"
                                    ? "bg-pink-600 text-white shadow-sm"
                                    : "bg-pink-50 text-zinc-600 hover:bg-pink-100"
                            }`}
                        >
                            Overdue Installments ({overdueList.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab("history")}
                            className={`rounded-xl px-4 py-2 text-sm font-semibold transition cursor-pointer ${
                                activeTab === "history"
                                    ? "bg-pink-600 text-white shadow-sm"
                                    : "bg-pink-50 text-zinc-600 hover:bg-pink-100"
                            }`}
                        >
                            Penalty Transaction History ({penalties.length})
                        </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <div className="relative">
                            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search loan # or customer..."
                                className="rounded-xl border border-pink-200 bg-pink-50/30 pl-9 pr-3 py-2 text-sm text-zinc-800 focus:border-pink-500 focus:outline-none"
                            />
                        </div>

                        {activeTab === "history" && (
                            <>
                                <select
                                    value={penaltyTypeFilter}
                                    onChange={(e) => setPenaltyTypeFilter(e.target.value)}
                                    className="rounded-xl border border-pink-200 bg-white px-3 py-2 text-sm text-zinc-700 focus:border-pink-500 focus:outline-none"
                                >
                                    <option value="">All Types</option>
                                    <option value="Initial">Initial (2%)</option>
                                    <option value="Monthly">Monthly (0.5%)</option>
                                </select>

                                <select
                                    value={penaltyStatusFilter}
                                    onChange={(e) => setPenaltyStatusFilter(e.target.value)}
                                    className="rounded-xl border border-pink-200 bg-white px-3 py-2 text-sm text-zinc-700 focus:border-pink-500 focus:outline-none"
                                >
                                    <option value="">All Statuses</option>
                                    <option value="UNPAID">Unpaid</option>
                                    <option value="PAID">Paid</option>
                                    <option value="WAIVED">Waived</option>
                                </select>
                            </>
                        )}
                    </div>
                </div>

                {/* Tab 1: Overdue Installments */}
                {activeTab === "overdue" ? (
                    <div className="overflow-hidden rounded-2xl border border-pink-100 bg-white shadow-sm">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-pink-100 bg-pink-50/40 text-xs uppercase tracking-wider text-zinc-500">
                                    <tr>
                                        <th className="px-4 py-3.5">Customer / Loan</th>
                                        <th className="px-4 py-3.5">Inst #</th>
                                        <th className="px-4 py-3.5">Due Date</th>
                                        <th className="px-4 py-3.5">Grace Exp.</th>
                                        <th className="px-4 py-3.5">Original (Rs.)</th>
                                        <th className="px-4 py-3.5">Paid (Rs.)</th>
                                        <th className="px-4 py-3.5">Remaining (Rs.)</th>
                                        <th className="px-4 py-3.5">Initial Fee</th>
                                        <th className="px-4 py-3.5">Monthly Fee</th>
                                        <th className="px-4 py-3.5">Total Outst.</th>
                                        <th className="px-4 py-3.5">Days Overdue</th>
                                        <th className="px-4 py-3.5">Status</th>
                                        <th className="px-4 py-3.5 text-right">Details</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-pink-50">
                                    {loading ? (
                                        <tr>
                                            <td colSpan={13} className="py-12 text-center text-zinc-500">
                                                Loading overdue installments...
                                            </td>
                                        </tr>
                                    ) : overdueList.length === 0 ? (
                                        <tr>
                                            <td colSpan={13} className="py-12 text-center text-zinc-500">
                                                No overdue installments found.
                                            </td>
                                        </tr>
                                    ) : (
                                        overdueList.map((row) => (
                                            <tr key={row.repaymentScheduleId} className="hover:bg-pink-50/30 transition">
                                                <td className="px-4 py-3.5">
                                                    <p className="font-semibold text-zinc-900">{row.customerName}</p>
                                                    <p className="text-xs font-mono text-pink-600">{row.loanNumber} (ID: {row.loanId})</p>
                                                </td>
                                                <td className="px-4 py-3.5 font-semibold text-zinc-800">#{row.installmentNumber}</td>
                                                <td className="px-4 py-3.5 text-zinc-600">{formatDate(row.dueDate)}</td>
                                                <td className="px-4 py-3.5 text-zinc-600">{formatDate(row.gracePeriodExpirationDate)}</td>
                                                <td className="px-4 py-3.5 font-medium text-zinc-800">Rs. {formatAmount(row.originalInstallmentAmount)}</td>
                                                <td className="px-4 py-3.5 font-medium text-emerald-700">Rs. {formatAmount(row.amountPaid)}</td>
                                                <td className="px-4 py-3.5 font-semibold text-zinc-900">Rs. {formatAmount(row.remainingInstallmentAmount)}</td>
                                                <td className="px-4 py-3.5 font-medium text-amber-600">Rs. {formatAmount(row.initialPenalty)}</td>
                                                <td className="px-4 py-3.5 font-medium text-amber-700">Rs. {formatAmount(row.additionalMonthlyPenalties)}</td>
                                                <td className="px-4 py-3.5 font-bold text-red-600">Rs. {formatAmount(row.totalOutstandingAmount)}</td>
                                                <td className="px-4 py-3.5">
                                                    <span className="inline-flex rounded-full bg-red-50 border border-red-200 px-2.5 py-0.5 text-xs font-semibold text-red-600">
                                                        {row.daysOverdue} d
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <span className="inline-flex rounded-full bg-pink-50 border border-pink-200 px-2.5 py-0.5 text-xs font-semibold text-pink-700">
                                                        {row.paymentStatus}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3.5 text-right">
                                                    <Button
                                                        size="sm"
                                                        variant="secondary"
                                                        icon={Eye}
                                                        onClick={() => openBreakdown(row.repaymentScheduleId)}
                                                    >
                                                        Breakdown
                                                    </Button>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                ) : (
                    /* Tab 2: Penalty Transaction History */
                    <div className="overflow-hidden rounded-2xl border border-pink-100 bg-white shadow-sm">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-pink-100 bg-pink-50/40 text-xs uppercase tracking-wider text-zinc-500">
                                    <tr>
                                        <th className="px-4 py-3.5">Loan / Customer</th>
                                        <th className="px-4 py-3.5">Penalty Type</th>
                                        <th className="px-4 py-3.5">Applied Date</th>
                                        <th className="px-4 py-3.5">Calculation Base</th>
                                        <th className="px-4 py-3.5">Rate (%)</th>
                                        <th className="px-4 py-3.5">Penalty Amount</th>
                                        <th className="px-4 py-3.5">Payment Status</th>
                                        <th className="px-4 py-3.5">Waiver Information</th>
                                        {canWaive && <th className="px-4 py-3.5 text-right">Actions</th>}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-pink-50">
                                    {loading ? (
                                        <tr>
                                            <td colSpan={canWaive ? 9 : 8} className="py-12 text-center text-zinc-500">
                                                Loading penalty transactions...
                                            </td>
                                        </tr>
                                    ) : penalties.length === 0 ? (
                                        <tr>
                                            <td colSpan={canWaive ? 9 : 8} className="py-12 text-center text-zinc-500">
                                                No penalty transactions found.
                                            </td>
                                        </tr>
                                    ) : (
                                        penalties.map((pt) => (
                                            <tr key={pt.id} className="hover:bg-pink-50/30 transition">
                                                <td className="px-4 py-3.5">
                                                    <p className="font-semibold text-zinc-900">{pt.customerName}</p>
                                                    <p className="text-xs font-mono text-pink-600">
                                                        {pt.loanNumber} • Inst #{pt.installmentNumber}
                                                    </p>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                                        pt.penaltyType === "Initial"
                                                            ? "bg-pink-50 text-pink-700 border border-pink-200"
                                                            : "bg-amber-50 text-amber-700 border border-amber-200"
                                                    }`}>
                                                        {pt.penaltyType} ({pt.billingPeriod})
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3.5 text-zinc-600">{formatDate(pt.appliedDate)}</td>
                                                <td className="px-4 py-3.5 font-medium text-zinc-800">
                                                    Rs. {formatAmount(pt.calculationBaseAmount)}
                                                </td>
                                                <td className="px-4 py-3.5 font-semibold text-zinc-700">
                                                    {Number(pt.penaltyRate).toFixed(2)}%
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <p className="font-bold text-zinc-900">Rs. {formatAmount(pt.penaltyAmount)}</p>
                                                    {Number(pt.paidAmount) > 0 && (
                                                        <p className="text-xs text-emerald-600">Paid: Rs. {formatAmount(pt.paidAmount)}</p>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    {pt.isWaived ? (
                                                        <span className="inline-flex rounded-full bg-zinc-100 border border-zinc-200 px-2.5 py-0.5 text-xs font-semibold text-zinc-600">
                                                            Waived
                                                        </span>
                                                    ) : pt.isPaid ? (
                                                        <span className="inline-flex rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                                                            Paid
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex rounded-full bg-red-50 border border-red-200 px-2.5 py-0.5 text-xs font-semibold text-red-600">
                                                            Unpaid (Rs. {formatAmount(pt.remainingPenaltyAmount)})
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3.5 text-xs text-zinc-600 max-w-xs">
                                                    {pt.isWaived ? (
                                                        <div>
                                                            <p className="font-semibold text-zinc-800">
                                                                By {pt.waivedByName || `User #${pt.waivedBy}`} on {formatDate(pt.waivedAt)}
                                                            </p>
                                                            <p className="text-zinc-500">{pt.waiverReason}</p>
                                                        </div>
                                                    ) : (
                                                        "—"
                                                    )}
                                                </td>
                                                {canWaive && (
                                                    <td className="px-4 py-3.5 text-right">
                                                        {!pt.isWaived && !pt.isPaid ? (
                                                            <Button
                                                                size="sm"
                                                                variant="secondary"
                                                                onClick={() => openWaiveModal(pt)}
                                                            >
                                                                Waive Fee
                                                            </Button>
                                                        ) : (
                                                            <span className="text-xs text-zinc-400">Settled</span>
                                                        )}
                                                    </td>
                                                )}
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* Installment Breakdown Modal (Section 9D) */}
                <Modal
                    isOpen={isBreakdownOpen}
                    onClose={() => setIsBreakdownOpen(false)}
                    title={breakdown ? `Installment #${breakdown.installmentNumber} Breakdown — ${breakdown.loanNumber}` : "Installment Penalty Breakdown"}
                    subtitle={breakdown ? `Due Date: ${formatDate(breakdown.dueDate)} | Grace Expires: ${formatDate(breakdown.gracePeriodExpirationDate)}` : ""}
                    maxWidth="2xl"
                >
                    {breakdownLoading ? (
                        <div className="py-10 text-center text-sm text-zinc-500">Loading breakdown...</div>
                    ) : breakdown ? (
                        <div className="space-y-5">
                            <div className="rounded-2xl border border-pink-100 bg-pink-50/30 p-5 space-y-3 text-sm">
                                <div className="flex justify-between">
                                    <span className="text-zinc-600">Original Installment:</span>
                                    <span className="font-semibold text-zinc-900">Rs. {formatAmount(breakdown.originalInstallment)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-zinc-600">Amount Paid:</span>
                                    <span className="font-semibold text-emerald-700">Rs. {formatAmount(breakdown.amountPaid)}</span>
                                </div>
                                <div className="flex justify-between border-t border-pink-100 pt-2">
                                    <span className="text-zinc-700 font-medium">Remaining Installment:</span>
                                    <span className="font-bold text-zinc-900">Rs. {formatAmount(breakdown.remainingInstallment)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-zinc-600">Initial Late Fee:</span>
                                    <span className="font-semibold text-amber-600">Rs. {formatAmount(breakdown.initialLateFee)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-zinc-600">Additional Monthly Penalty:</span>
                                    <span className="font-semibold text-amber-700">Rs. {formatAmount(breakdown.additionalMonthlyPenalty)}</span>
                                </div>
                                {Number(breakdown.penaltyPaid) > 0 && (
                                    <div className="flex justify-between">
                                        <span className="text-zinc-600">Penalty Paid:</span>
                                        <span className="font-semibold text-emerald-700">- Rs. {formatAmount(breakdown.penaltyPaid)}</span>
                                    </div>
                                )}
                                <div className="flex justify-between border-t border-pink-200 pt-3 text-base">
                                    <span className="font-bold text-zinc-900">Total Outstanding:</span>
                                    <span className="font-bold text-pink-600">Rs. {formatAmount(breakdown.totalOutstanding)}</span>
                                </div>
                            </div>

                            {breakdown.penalties && breakdown.penalties.length > 0 && (
                                <div>
                                    <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-2">
                                        Penalty Transactions Applied
                                    </h3>
                                    <div className="rounded-xl border border-pink-100 overflow-hidden">
                                        <table className="w-full text-left text-xs">
                                            <thead className="bg-pink-50/40 text-zinc-500">
                                                <tr>
                                                    <th className="px-3 py-2">Type</th>
                                                    <th className="px-3 py-2">Applied</th>
                                                    <th className="px-3 py-2">Base</th>
                                                    <th className="px-3 py-2">Rate</th>
                                                    <th className="px-3 py-2">Amount</th>
                                                    <th className="px-3 py-2">Status</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-pink-50">
                                                {breakdown.penalties.map((p) => (
                                                    <tr key={p.id}>
                                                        <td className="px-3 py-2 font-medium">{p.penaltyType} ({p.billingPeriod})</td>
                                                        <td className="px-3 py-2">{formatDate(p.appliedDate)}</td>
                                                        <td className="px-3 py-2">Rs. {formatAmount(p.calculationBaseAmount)}</td>
                                                        <td className="px-3 py-2">{Number(p.penaltyRate).toFixed(2)}%</td>
                                                        <td className="px-3 py-2 font-semibold">Rs. {formatAmount(p.penaltyAmount)}</td>
                                                        <td className="px-3 py-2">
                                                            {p.isWaived ? "Waived" : p.isPaid ? "Paid" : "Unpaid"}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}

                            <div className="flex justify-end">
                                <Button variant="secondary" onClick={() => setIsBreakdownOpen(false)}>
                                    Close
                                </Button>
                            </div>
                        </div>
                    ) : null}
                </Modal>

                {/* Waive Penalty Modal */}
                <Modal
                    isOpen={isWaiveOpen}
                    onClose={() => !waiving && setIsWaiveOpen(false)}
                    title="Waive Penalty Charge"
                    subtitle={selectedPenalty ? `Loan ${selectedPenalty.loanNumber} • Inst #${selectedPenalty.installmentNumber} • ${selectedPenalty.penaltyType} Fee (Rs. ${formatAmount(selectedPenalty.remainingPenaltyAmount)})` : ""}
                    maxWidth="lg"
                >
                    <Form onSubmit={handleWaiveSubmit} error={waiveError}>
                        <Textarea
                            label="Authorized Waiver Reason *"
                            name="waiverReason"
                            value={waiverReason}
                            onChange={(e) => setWaiverReason(e.target.value)}
                            rows={3}
                            maxLength={500}
                            placeholder="Enter justification for waiving this late-payment penalty (recorded in Audit Logs)..."
                            required
                        />
                        <div className="flex justify-end gap-3 pt-4 border-t border-pink-100">
                            <Button type="button" variant="secondary" onClick={() => setIsWaiveOpen(false)} disabled={waiving}>
                                Cancel
                            </Button>
                            <Button type="submit" loading={waiving} loadingText="Waiving...">
                                Confirm Waiver
                            </Button>
                        </div>
                    </Form>
                </Modal>
            </div>
        </MainLayout>
    );
}
