import { useCallback, useEffect, useState } from "react";
import {
    CalendarDays,
    Search,
    RefreshCw,
    Download,
    CreditCard,
    CheckCircle2,
    Clock,
    AlertCircle,
    Wallet,
    DollarSign,
    Sparkles
} from "lucide-react";

import MainLayout from "../components/layout/MainLayout";
import { Button, Select, Modal } from "../components/common";
import SubmitPaymentModal from "../modals/repayments/SubmitPaymentModal";
import LoanAgreementPreviewModal from "../modals/loans/LoanAgreementPreviewModal";

import { getAllLoans, getMyLoans, getLoanSchedule } from "../services/loanService";
import { generateRepaymentSchedule, submitRepayment } from "../services/repaymentService";
import { getInstallmentPenaltyBreakdown } from "../services/latePaymentService";
import { getMyRole } from "../services/roleService";
import { getCurrentUser, getUserId } from "../utils/auth";
import { generateLoanAgreementPdf } from "../utils/pdfGenerator";

const formatAmount = (amount) =>
    Number(amount || 0).toLocaleString("en-PK", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

const getScheduleStatusBadge = (statusKey) => {
    const key = (statusKey || "").toUpperCase();
    if (key.includes("COMPLETED") || (key.includes("PAID") && !key.includes("PARTIAL"))) {
        return "bg-emerald-50 text-emerald-700 border border-emerald-200";
    }
    if (key.includes("PARTIAL")) {
        return "bg-amber-50 text-amber-700 border border-amber-200";
    }
    if (key.includes("OVERDUE") || key.includes("DEFAULT")) {
        return "bg-red-50 text-red-600 border border-red-200";
    }
    return "bg-pink-50 text-pink-700 border border-pink-200";
};

export default function RepaymentSchedules() {
    const currentUser = getCurrentUser();
    const currentUserId = getUserId();

    const [loans, setLoans] = useState([]);
    const [myLoansList, setMyLoansList] = useState([]);
    const [selectedLoanId, setSelectedLoanId] = useState("");
    const [schedules, setSchedules] = useState([]);
    const [isStaff, setIsStaff] = useState(false);

    const [loading, setLoading] = useState(true);
    const [scheduleLoading, setScheduleLoading] = useState(false);
    const [generating, setGenerating] = useState(false);
    const [paymentSubmitting, setPaymentSubmitting] = useState(false);

    const [statusFilter, setStatusFilter] = useState("all");
    const [searchLoan, setSearchLoan] = useState("");

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [modalError, setModalError] = useState("");

    const [isPayModalOpen, setIsPayModalOpen] = useState(false);
    const [isAgreementPreviewOpen, setIsAgreementPreviewOpen] = useState(false);
    const [isBreakdownOpen, setIsBreakdownOpen] = useState(false);
    const [breakdownData, setBreakdownData] = useState(null);
    const [breakdownLoading, setBreakdownLoading] = useState(false);

    // Load user role & accessible loans
    const loadLoans = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const roleRes = await getMyRole().catch(() => null);
            const roleKey = (roleRes?.data?.key || roleRes?.key || "").toUpperCase();
            const staff = roleKey === "ADMIN" || roleKey === "MANAGER" || roleKey === "OFFICER";
            setIsStaff(staff);

            // Fetch current user's personal loans (used for personal payment submission)
            const myLoansRes = await getMyLoans({ statusKey: "LOAN_ACTIVE", pageSize: 50 }).catch(() => []);
            const myLoansData = Array.isArray(myLoansRes?.data) ? myLoansRes.data : Array.isArray(myLoansRes) ? myLoansRes : [];
            setMyLoansList(myLoansData);

            let allActiveLoans = [];
            if (staff) {
                const staffLoansRes = await getAllLoans({ statusKey: "LOAN_ACTIVE", pageSize: 100 }).catch(() => []);
                allActiveLoans = Array.isArray(staffLoansRes?.data) ? staffLoansRes.data : Array.isArray(staffLoansRes) ? staffLoansRes : [];
            } else {
                allActiveLoans = myLoansData;
            }

            setLoans(allActiveLoans);
            if (allActiveLoans.length > 0 && !selectedLoanId) {
                setSelectedLoanId(String(allActiveLoans[0].id));
            }
        } catch (err) {
            setError(err.response?.data?.message || "Failed to load active loan portfolio.");
        } finally {
            setLoading(false);
        }
    }, [selectedLoanId]);

    // Fetch schedule for the selected loan
    const fetchSchedule = useCallback(async (loanId) => {
        if (!loanId) {
            setSchedules([]);
            return;
        }

        try {
            setScheduleLoading(true);
            setError("");
            const res = await getLoanSchedule(loanId);
            const list = Array.isArray(res?.data)
                ? res.data
                : Array.isArray(res)
                    ? res
                    : Array.isArray(res?.data?.data)
                        ? res.data.data
                        : [];
            setSchedules(list);
        } catch (err) {
            setError(err.response?.data?.message || "Unable to load amortization schedule for this loan.");
            setSchedules([]);
        } finally {
            setScheduleLoading(false);
        }
    }, []);

    useEffect(() => {
        loadLoans();
    }, [loadLoans]);

    useEffect(() => {
        if (selectedLoanId) {
            fetchSchedule(selectedLoanId);
        }
    }, [selectedLoanId, fetchSchedule]);

    const selectedLoan = loans.find((l) => String(l.id) === String(selectedLoanId));

    // Check if the selected loan belongs to the logged in user
    const isMyLoan = Boolean(
        selectedLoan &&
        (String(selectedLoan.borrowerId || selectedLoan.customerId) === String(currentUserId) ||
            myLoansList.some((ml) => String(ml.id) === String(selectedLoan.id)))
    );

    // Generate schedule if empty
    const handleGenerateSchedule = async () => {
        if (!selectedLoanId) return;
        try {
            setGenerating(true);
            setError("");
            setSuccess("");
            const nextMonth = new Date();
            nextMonth.setMonth(nextMonth.getMonth() + 1);
            await generateRepaymentSchedule(Number(selectedLoanId), {
                firstDueDate: nextMonth.toISOString()
            });
            setSuccess("Repayment schedule successfully initialized.");
            await fetchSchedule(selectedLoanId);
        } catch (err) {
            setError(err.response?.data?.message || "Failed to generate schedule.");
        } finally {
            setGenerating(false);
        }
    };

    // Filter installments
    const filteredSchedules = schedules.filter((s) => {
        const key = (s.statusKey || s.statusName || "").toUpperCase();
        if (statusFilter === "pending") {
            return !key.includes("COMPLETED") && !key.includes("PAID");
        }
        if (statusFilter === "paid") {
            return key.includes("COMPLETED") || key.includes("PAID");
        }
        if (statusFilter === "overdue") {
            return key.includes("OVERDUE") || key.includes("DEFAULT");
        }
        return true;
    });

    // Handle payment submission (only for personal loans)
    const handleSubmitPayment = async (data) => {
        try {
            setPaymentSubmitting(true);
            setModalError("");
            await submitRepayment(data);
            setSuccess("Payment submitted successfully. Awaiting official verification.");
            setIsPayModalOpen(false);
            if (selectedLoanId) {
                await fetchSchedule(selectedLoanId);
            }
        } catch (err) {
            setModalError(err.response?.data?.message || "Failed to submit repayment installment.");
        } finally {
            setPaymentSubmitting(false);
        }
    };

    // Download PDF agreement/schedule
    const handleDownloadPdf = () => {
        if (!selectedLoan) return;
        const officer = selectedLoan.assignedOfficerName || selectedLoan.officerName || selectedLoan.assignedToUserName || (currentUser?.roleKey?.includes("OFFICER") ? currentUser.fullName : "Ayesha Fatima");
        generateLoanAgreementPdf(selectedLoan, schedules, {
            officerName: officer
        });
    };

    return (
        <MainLayout user={currentUser}>
            <div className="space-y-6">
                {/* Header */}
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                    <div className="min-w-0">
                        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 flex flex-wrap items-center gap-2">
                            <span>Repayment Schedules</span>
                            <span className="inline-flex items-center whitespace-nowrap rounded-full bg-pink-100 px-2.5 py-0.5 text-xs font-semibold text-pink-700">
                                Amortization
                            </span>
                        </h1>
                        <p className="mt-1 text-sm text-zinc-500">
                            View official installment breakdown, due dates, principal & interest allocations, and settlement records.
                        </p>
                    </div>

                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
                        {myLoansList.length > 0 && (
                            <Button
                                onClick={() => setIsPayModalOpen(true)}
                                icon={CreditCard}
                                className="whitespace-nowrap"
                            >
                                Pay My Installment
                            </Button>
                        )}

                        {selectedLoan && (
                            <Button
                                variant="secondary"
                                icon={Download}
                                onClick={handleDownloadPdf}
                                className="whitespace-nowrap"
                            >
                                Download PDF
                            </Button>
                        )}

                        <Button
                            variant="secondary"
                            icon={RefreshCw}
                            onClick={() => {
                                if (selectedLoanId) fetchSchedule(selectedLoanId);
                                loadLoans();
                            }}
                            loading={loading || scheduleLoading}
                            className="whitespace-nowrap"
                        >
                            Refresh
                        </Button>
                    </div>
                </div>

                {error && (
                    <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-600">
                        {error}
                    </div>
                )}

                {success && (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
                        {success}
                    </div>
                )}

                {/* Loan Selector Bar */}
                <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-xl shadow-pink-500/5">
                    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                        <div className="flex-1 md:max-w-md">
                            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-pink-900/70">
                                Select Active Loan
                            </label>
                            <select
                                value={selectedLoanId}
                                onChange={(e) => setSelectedLoanId(e.target.value)}
                                className="w-full rounded-xl border border-pink-200 bg-pink-50/30 px-3.5 py-2.5 text-sm font-medium text-zinc-800 outline-none transition focus:border-pink-500 focus:bg-white focus:ring-4 focus:ring-pink-500/10"
                            >
                                {loans.length === 0 ? (
                                    <option value="">No active loans available</option>
                                ) : (
                                    loans.map((l) => (
                                        <option key={l.id} value={l.id}>
                                            Loan #{l.loanNumber || l.id} — {l.borrowerName || "Me"} (Bal: PKR {formatAmount(l.outstandingBalance)})
                                        </option>
                                    ))
                                )}
                            </select>
                        </div>

                        {selectedLoan && (
                            <div className="flex flex-wrap items-center gap-4 text-sm">
                                <div className="rounded-xl border border-pink-100 bg-pink-50/50 px-3.5 py-2">
                                    <span className="text-xs text-zinc-500">Borrower: </span>
                                    <span className="font-semibold text-zinc-900">{selectedLoan.borrowerName || "Me"}</span>
                                </div>
                                <div className="rounded-xl border border-pink-100 bg-pink-50/50 px-3.5 py-2">
                                    <span className="text-xs text-zinc-500">Loan Status: </span>
                                    <span className="font-semibold text-emerald-700">Active</span>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Selected Loan Financial Summary Cards */}
                {selectedLoan && (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="rounded-2xl border border-pink-100 bg-gradient-to-br from-white to-pink-50/40 p-5 shadow-sm">
                            <div className="flex items-center justify-between text-pink-600">
                                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Sanctioned Amount</span>
                                <DollarSign size={18} />
                            </div>
                            <p className="mt-2 text-xl font-bold text-zinc-900">
                                PKR {formatAmount(selectedLoan.amount || selectedLoan.principalAmount)}
                            </p>
                            <p className="mt-1 text-xs text-zinc-500">
                                Interest: {selectedLoan.interestRate || 0}% per annum
                            </p>
                        </div>

                        <div className="rounded-2xl border border-pink-100 bg-gradient-to-br from-white to-pink-50/40 p-5 shadow-sm">
                            <div className="flex items-center justify-between text-pink-600">
                                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Monthly Installment</span>
                                <Wallet size={18} />
                            </div>
                            <p className="mt-2 text-xl font-bold text-pink-600">
                                PKR {formatAmount(selectedLoan.monthlyInstallment)}
                            </p>
                            <p className="mt-1 text-xs text-zinc-500">
                                Term: {selectedLoan.termMonths || 0} Months
                            </p>
                        </div>

                        <div className="rounded-2xl border border-pink-100 bg-gradient-to-br from-white to-pink-50/40 p-5 shadow-sm">
                            <div className="flex items-center justify-between text-emerald-600">
                                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Total Paid</span>
                                <CheckCircle2 size={18} />
                            </div>
                            <p className="mt-2 text-xl font-bold text-emerald-700">
                                PKR {formatAmount(selectedLoan.totalPaid || 0)}
                            </p>
                            <p className="mt-1 text-xs text-zinc-500">
                                Recorded repayments
                            </p>
                        </div>

                        <div className="rounded-2xl border border-pink-100 bg-gradient-to-br from-white to-pink-50/40 p-5 shadow-sm">
                            <div className="flex items-center justify-between text-rose-600">
                                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Outstanding Balance</span>
                                <Clock size={18} />
                            </div>
                            <p className="mt-2 text-xl font-bold text-zinc-900">
                                PKR {formatAmount(selectedLoan.outstandingBalance)}
                            </p>
                            <p className="mt-1 text-xs text-zinc-500">
                                Remaining liability
                            </p>
                        </div>
                    </div>
                )}

                {/* Installment Table Section */}
                <div className="rounded-2xl border border-pink-100 bg-white shadow-xl shadow-pink-500/5 overflow-hidden">
                    {/* Filter Tabs */}
                    <div className="flex flex-col gap-3 border-b border-pink-100 p-4 sm:flex-row sm:items-center sm:justify-between bg-pink-50/20">
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setStatusFilter("all")}
                                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                                    statusFilter === "all"
                                        ? "bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-sm"
                                        : "text-zinc-600 hover:bg-pink-100/60"
                                }`}
                            >
                                All Installments ({schedules.length})
                            </button>
                            <button
                                type="button"
                                onClick={() => setStatusFilter("pending")}
                                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                                    statusFilter === "pending"
                                        ? "bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-sm"
                                        : "text-zinc-600 hover:bg-pink-100/60"
                                }`}
                            >
                                Pending / Upcoming
                            </button>
                            <button
                                type="button"
                                onClick={() => setStatusFilter("paid")}
                                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                                    statusFilter === "paid"
                                        ? "bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-sm"
                                        : "text-zinc-600 hover:bg-pink-100/60"
                                }`}
                            >
                                Paid
                            </button>
                        </div>

                        {schedules.length === 0 && selectedLoan && isStaff && (
                            <Button
                                size="sm"
                                icon={Sparkles}
                                onClick={handleGenerateSchedule}
                                loading={generating}
                            >
                                Initialize Schedule
                            </Button>
                        )}
                    </div>

                    {/* Table */}
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm text-zinc-700">
                            <thead className="border-b border-pink-100 bg-pink-50/50 text-[11px] font-bold uppercase tracking-wider text-pink-900/70">
                                <tr>
                                    <th className="px-5 py-3.5">Inst #</th>
                                    <th className="px-5 py-3.5">Due Date</th>
                                    <th className="px-5 py-3.5">Principal</th>
                                    <th className="px-5 py-3.5">Interest</th>
                                    <th className="px-5 py-3.5">Total Due</th>
                                    <th className="px-5 py-3.5">Paid Amount</th>
                                    <th className="px-5 py-3.5">Remaining</th>
                                    <th className="px-5 py-3.5">Late Penalty</th>
                                    <th className="px-5 py-3.5">Total Outst.</th>
                                    <th className="px-5 py-3.5">Status</th>
                                    <th className="px-5 py-3.5 text-right">Details</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-pink-100/60">
                                {scheduleLoading ? (
                                    <tr>
                                        <td colSpan={10} className="py-12 text-center text-zinc-500">
                                            Loading amortization schedule...
                                        </td>
                                    </tr>
                                ) : filteredSchedules.length === 0 ? (
                                    <tr>
                                        <td colSpan={10} className="py-12 text-center text-zinc-500">
                                            {schedules.length === 0
                                                ? "No amortization schedule found for this loan. Click 'Initialize Schedule' to generate it."
                                                : "No installments match the selected filter."}
                                        </td>
                                    </tr>
                                ) : (
                                    filteredSchedules.map((s, idx) => {
                                        const installmentNo = s.installmentNumber || idx + 1;
                                        const total = Number(s.totalDue || s.totalAmount || 0);
                                        const paid = Number(s.paidAmount || 0);
                                        const remaining = Number(s.remainingInstallment ?? Math.max(0, total - paid));
                                        const outstandingPenalty = Number(s.outstandingPenalty || 0);
                                        const totalOutstanding = Number(s.totalOutstanding ?? (remaining + outstandingPenalty));
                                        const statusKey = s.statusKey || s.statusName || "REPAYMENT_PENDING";

                                        return (
                                            <tr key={s.id || idx} className="hover:bg-pink-50/30 transition">
                                                <td className="px-5 py-3.5 font-bold text-zinc-900">
                                                    #{installmentNo}
                                                </td>
                                                <td className="px-5 py-3.5 text-zinc-600">
                                                    {s.dueDate ? new Date(s.dueDate).toLocaleDateString("en-PK", {
                                                        year: "numeric",
                                                        month: "short",
                                                        day: "numeric"
                                                    }) : "—"}
                                                </td>
                                                <td className="px-5 py-3.5 font-mono text-zinc-700">
                                                    PKR {formatAmount(s.principalDue || s.principalAmount)}
                                                </td>
                                                <td className="px-5 py-3.5 font-mono text-zinc-700">
                                                    PKR {formatAmount(s.interestDue || s.interestAmount)}
                                                </td>
                                                <td className="px-5 py-3.5 font-mono font-bold text-zinc-900">
                                                    PKR {formatAmount(total)}
                                                </td>
                                                <td className="px-5 py-3.5 font-mono text-emerald-700 font-medium">
                                                    PKR {formatAmount(paid)}
                                                </td>
                                                <td className="px-5 py-3.5 font-mono font-semibold text-zinc-800">
                                                    PKR {formatAmount(remaining)}
                                                </td>
                                                <td className="px-5 py-3.5 font-mono text-amber-600 font-semibold">
                                                    PKR {formatAmount(outstandingPenalty)}
                                                </td>
                                                <td className="px-5 py-3.5 font-mono font-bold text-rose-600">
                                                    PKR {formatAmount(totalOutstanding)}
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${getScheduleStatusBadge(statusKey)}`}>
                                                        {s.statusName || (totalOutstanding <= 0 ? "Paid" : "Pending")}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3.5 text-right">
                                                    <Button
                                                        size="sm"
                                                        variant="secondary"
                                                        onClick={async () => {
                                                            setIsBreakdownOpen(true);
                                                            setBreakdownLoading(true);
                                                            setBreakdownData(null);
                                                            try {
                                                                const res = await getInstallmentPenaltyBreakdown(s.id);
                                                                setBreakdownData(res?.data || null);
                                                            } catch {
                                                                setBreakdownData({
                                                                    installmentNumber: installmentNo,
                                                                    originalInstallment: total,
                                                                    amountPaid: paid,
                                                                    remainingInstallment: remaining,
                                                                    initialLateFee: Number(s.initialPenalty || 0),
                                                                    additionalMonthlyPenalty: Number(s.additionalMonthlyPenalty || 0),
                                                                    totalOutstanding: totalOutstanding
                                                                });
                                                            } finally {
                                                                setBreakdownLoading(false);
                                                            }
                                                        }}
                                                    >
                                                        Breakdown
                                                    </Button>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Installment Breakdown Modal */}
                <Modal
                    isOpen={isBreakdownOpen}
                    onClose={() => setIsBreakdownOpen(false)}
                    title={breakdownData ? `Installment #${breakdownData.installmentNumber} Repayment Details` : "Repayment Details"}
                    maxWidth="lg"
                >
                    {breakdownLoading ? (
                        <div className="py-8 text-center text-sm text-zinc-500">Loading installment breakdown...</div>
                    ) : breakdownData ? (
                        <div className="space-y-4">
                            <div className="rounded-2xl border border-pink-100 bg-pink-50/40 p-5 space-y-2.5 text-sm">
                                <div className="flex justify-between">
                                    <span className="text-zinc-600">Original Installment:</span>
                                    <span className="font-semibold text-zinc-900">Rs. {formatAmount(breakdownData.originalInstallment)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-zinc-600">Amount Paid:</span>
                                    <span className="font-semibold text-emerald-700">Rs. {formatAmount(breakdownData.amountPaid)}</span>
                                </div>
                                <div className="flex justify-between border-t border-pink-100 pt-2">
                                    <span className="text-zinc-700 font-medium">Remaining Installment:</span>
                                    <span className="font-bold text-zinc-900">Rs. {formatAmount(breakdownData.remainingInstallment)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-zinc-600">Initial Late Fee:</span>
                                    <span className="font-semibold text-amber-600">Rs. {formatAmount(breakdownData.initialLateFee)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-zinc-600">Additional Monthly Penalty:</span>
                                    <span className="font-semibold text-amber-700">Rs. {formatAmount(breakdownData.additionalMonthlyPenalty)}</span>
                                </div>
                                <div className="flex justify-between border-t border-pink-200 pt-2.5 text-base font-bold">
                                    <span className="text-zinc-900">Total Outstanding:</span>
                                    <span className="text-pink-600">Rs. {formatAmount(breakdownData.totalOutstanding)}</span>
                                </div>
                            </div>
                            <div className="flex justify-end">
                                <Button variant="secondary" onClick={() => setIsBreakdownOpen(false)}>
                                    Close
                                </Button>
                            </div>
                        </div>
                    ) : null}
                </Modal>

                {/* Personal Installment Payment Modal */}
                <SubmitPaymentModal
                    isOpen={isPayModalOpen}
                    loans={myLoansList}
                    onClose={() => setIsPayModalOpen(false)}
                    onSubmit={handleSubmitPayment}
                    loading={paymentSubmitting}
                    error={modalError}
                />
            </div>
        </MainLayout>
    );
}
