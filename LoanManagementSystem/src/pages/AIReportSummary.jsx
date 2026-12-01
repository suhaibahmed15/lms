import { useState } from "react";
import {
    Sparkles, FileText, AlertTriangle,
    CheckCircle2,
    TrendingUp,
    Database,
    Lightbulb,
    Landmark,
    CreditCard,
    Wallet,
    Clock,
    BarChart3
} from "lucide-react";
import MainLayout from "../components/layout/MainLayout";
import { Button } from "../components/common";
import { summarizeReport } from "../services/aiService";
import { getCurrentUser } from "../utils/auth";

const REPORT_TYPES = [
    { id: "loans", label: "Loan Portfolio Summary", icon: Landmark },
    { id: "repayments", label: "Repayment Collection Summary", icon: CreditCard },
    { id: "outstanding", label: "Outstanding Loan Summary", icon: Wallet },
    { id: "overdue", label: "Overdue Installments Summary", icon: AlertTriangle },
    { id: "disbursements", label: "Loan Disbursement Summary", icon: TrendingUp }
];

const formatCurrency = (val) =>
    Number(val || 0).toLocaleString("en-PK", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

export default function AIReportSummary() {
    const user = getCurrentUser();

    const [reportType, setReportType] = useState("loans");
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");
    const [search, setSearch] = useState("");
    const [customFocus, setCustomFocus] = useState("");

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [result, setResult] = useState(null);

    const handleSummarize = async (e) => {
        if (e) e.preventDefault();
        try {
            setLoading(true);
            setError("");

            const res = await summarizeReport({
                reportType,
                fromDate: fromDate || null,
                toDate: toDate || null,
                search: search.trim() || null,
                customFocus: customFocus.trim() || null
            });

            setResult(res?.data || res);
        } catch (err) {
            const msg =
                err.response?.data?.detail ||
                err.response?.data?.message ||
                "Unable to generate AI report summary.";
            setError(msg);
        } finally {
            setLoading(false);
        }
    };

    const snapshot = result?.dataSnapshot;

    return (
        <MainLayout user={user}>
            <div className="space-y-6">
                {/* Header */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 flex items-center gap-2.5">
                            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-md shadow-pink-500/25">
                                <FileText size={19} />
                            </span>
                            <span>AI Report Summarization</span>
                        </h1>
                        <p className="mt-1 text-sm text-zinc-500">
                            Generate executive summaries from role-scoped LMS financial and operational reports in SQL Server.
                        </p>
                    </div>
                </div>

                {/* Configuration Form */}
                <form
                    onSubmit={handleSummarize}
                    className="rounded-3xl border border-pink-100 bg-white p-6 shadow-xl shadow-pink-500/5 space-y-5"
                >
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 mb-2.5">
                            1. Select Report Category
                        </label>
                        <div className="flex flex-wrap gap-2">
                            {REPORT_TYPES.map((type) => {
                                const Icon = type.icon;
                                const active = reportType === type.id;
                                return (
                                    <button
                                        key={type.id}
                                        type="button"
                                        onClick={() => setReportType(type.id)}
                                        className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${active
                                                ? "bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-md shadow-pink-500/25"
                                                : "border border-pink-100 bg-pink-50/30 text-zinc-700 hover:bg-pink-50"
                                            }`}
                                    >
                                        <Icon size={15} />
                                        {type.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                            <label className="block text-xs font-semibold text-zinc-600 mb-1">
                                From Date (Optional)
                            </label>
                            <input
                                type="date"
                                value={fromDate}
                                onChange={(e) => setFromDate(e.target.value)}
                                className="w-full rounded-xl border border-pink-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-pink-500 focus:outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-zinc-600 mb-1">
                                To Date (Optional)
                            </label>
                            <input
                                type="date"
                                value={toDate}
                                onChange={(e) => setToDate(e.target.value)}
                                className="w-full rounded-xl border border-pink-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-pink-500 focus:outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-zinc-600 mb-1">
                                Filter by Loan # or Borrower
                            </label>
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="e.g. LN-2026 or Elon"
                                className="w-full rounded-xl border border-pink-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder-zinc-400 focus:border-pink-500 focus:outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-zinc-600 mb-1">
                                Focus Area (Optional)
                            </label>
                            <input
                                type="text"
                                value={customFocus}
                                onChange={(e) => setCustomFocus(e.target.value)}
                                placeholder="e.g. Highlight high-risk accounts"
                                className="w-full rounded-xl border border-pink-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder-zinc-400 focus:border-pink-500 focus:outline-none"
                            />
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-pink-100">
                        <span className="text-xs text-zinc-500 flex items-center gap-1.5">
                            <Database size={14} className="text-pink-600" />
                            Queries live SQL Server data within your authorized role scope
                        </span>
                        <Button
                            type="submit"
                            variant="primary"
                            icon={Sparkles}
                            loading={loading}
                            loadingText="Summarizing..."
                            className="bg-gradient-to-r from-pink-500 to-rose-600 text-white shadow-lg shadow-pink-500/25"
                        >
                            Generate Report Summary
                        </Button>
                    </div>
                </form>

                {error && (
                    <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700 flex items-start gap-2.5">
                        <AlertTriangle size={18} className="shrink-0 mt-0.5 text-red-600" />
                        <div>
                            <p className="font-semibold">AI Summarization Error</p>
                            <p className="mt-0.5 text-xs">{error}</p>
                        </div>
                    </div>
                )}

                {result && (
                    <div className="space-y-6">
                        {/* Metadata Strip */}
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-pink-200 bg-pink-50/60 px-5 py-3 text-xs text-zinc-700">
                            <div className="flex flex-wrap items-center gap-3">
                                <span className="font-bold text-pink-700 flex items-center gap-1.5">
                                    <Sparkles size={14} /> {result.reportCategoryTitle}
                                </span>
                                <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold border border-pink-200">
                                    {snapshot?.dataScope}
                                </span>
                                <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold border border-pink-200">
                                    {snapshot?.totalRecords ?? 0} DB Records Analyzed
                                </span>
                            </div>
                            <span className="flex items-center gap-1 text-zinc-500">
                                <Clock size={12} />
                                {new Date(result.generatedAt).toLocaleString()}
                            </span>
                        </div>

                        {!result.hasRecords ? (
                            <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-6 text-sm text-amber-800">
                                <p className="font-bold">No Database Records Found</p>
                                <p className="mt-1 text-xs leading-relaxed">{result.executiveSummary}</p>
                            </div>
                        ) : (
                            <>
                                {/* Live Database KPI Snapshot */}
                                {snapshot && (
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                        <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-sm">
                                            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                                                Database Records
                                            </span>
                                            <p className="mt-2 text-2xl font-bold text-zinc-900 font-mono">
                                                {snapshot.totalRecords}
                                            </p>
                                            <p className="mt-1 text-xs text-zinc-500">Category: {snapshot.reportCategoryTitle}</p>
                                        </div>

                                        <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-sm">
                                            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                                                {snapshot.primaryMetricLabel}
                                            </span>
                                            <p className="mt-2 text-2xl font-bold text-zinc-900 font-mono">
                                                PKR {formatCurrency(snapshot.totalPrimaryAmount)}
                                            </p>
                                            <p className="mt-1 text-xs text-zinc-500">Real aggregated SQL total</p>
                                        </div>

                                        <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-sm">
                                            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                                                {snapshot.secondaryMetricLabel}
                                            </span>
                                            <p className="mt-2 text-2xl font-bold text-pink-600 font-mono">
                                                PKR {formatCurrency(snapshot.totalSecondaryAmount)}
                                            </p>
                                            <p className="mt-1 text-xs text-zinc-500">
                                                Avg Interest Rate: {snapshot.averageInterestRate}%
                                            </p>
                                        </div>
                                    </div>
                                )}

                                {/* Executive Summary */}
                                <div className="rounded-3xl border border-pink-200 bg-gradient-to-br from-white via-pink-50/20 to-white p-6 shadow-md">
                                    <h2 className="text-sm font-bold uppercase tracking-wider text-pink-700 mb-3 flex items-center gap-2">
                                        <Sparkles size={16} /> Executive Summary
                                    </h2>
                                    <p className="text-sm leading-relaxed text-zinc-800 whitespace-pre-line">
                                        {result.executiveSummary}
                                    </p>
                                </div>

                                {/* Important Statistics */}
                                {result.importantStatistics?.length > 0 && (
                                    <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-sm">
                                        <h3 className="text-xs font-bold uppercase tracking-wider text-pink-700 mb-3 flex items-center gap-1.5">
                                            <BarChart3 size={15} /> Important Statistics
                                        </h3>
                                        <div className="flex flex-wrap gap-2">
                                            {result.importantStatistics.map((stat, idx) => (
                                                <span
                                                    key={idx}
                                                    className="rounded-xl border border-pink-200 bg-pink-50/60 px-3 py-1.5 text-xs font-semibold text-zinc-800"
                                                >
                                                    {stat}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Observations, Risks, Recommendations */}
                                <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                                    <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
                                        <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 mb-3 flex items-center gap-1.5">
                                            <CheckCircle2 size={15} /> Key Observations
                                        </h3>
                                        <ul className="space-y-2.5 text-xs text-zinc-700 leading-relaxed">
                                            {(result.keyObservations || []).map((item, i) => (
                                                <li key={i} className="flex items-start gap-2">
                                                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                                                    <span>{item}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>

                                    <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
                                        <h3 className="text-xs font-bold uppercase tracking-wider text-amber-700 mb-3 flex items-center gap-1.5">
                                            <AlertTriangle size={15} /> Potential Risks
                                        </h3>
                                        <ul className="space-y-2.5 text-xs text-zinc-700 leading-relaxed">
                                            {(result.potentialRisks || []).map((item, i) => (
                                                <li key={i} className="flex items-start gap-2">
                                                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                                                    <span>{item}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>

                                    <div className="rounded-2xl border border-pink-200 bg-white p-5 shadow-sm">
                                        <h3 className="text-xs font-bold uppercase tracking-wider text-pink-700 mb-3 flex items-center gap-1.5">
                                            <Lightbulb size={15} /> Recommendations
                                        </h3>
                                        <ul className="space-y-2.5 text-xs text-zinc-700 leading-relaxed">
                                            {(result.recommendations || []).map((item, i) => (
                                                <li key={i} className="flex items-start gap-2">
                                                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-pink-500" />
                                                    <span>{item}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                </div>

                                {/* Underlying DB Records Table */}
                                {snapshot?.sampleRecords?.length > 0 && (
                                    <div className="overflow-hidden rounded-2xl border border-pink-100 bg-white shadow-sm">
                                        <div className="border-b border-pink-100 bg-pink-50/30 px-5 py-3 flex items-center justify-between">
                                            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                                                Underlying SQL Server Records ({snapshot.sampleRecords.length})
                                            </h3>
                                        </div>
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-left text-xs">
                                                <thead>
                                                    <tr className="border-b border-pink-100 text-[11px] font-bold uppercase text-zinc-500">
                                                        <th className="px-4 py-3">Reference #</th>
                                                        <th className="px-4 py-3">Party / Borrower</th>
                                                        <th className="px-4 py-3">Date</th>
                                                        <th className="px-4 py-3 text-right">Amount (PKR)</th>
                                                        <th className="px-4 py-3 text-right">
                                                            {snapshot.secondaryMetricLabel}
                                                        </th>
                                                        <th className="px-4 py-3">Status</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-pink-50">
                                                    {snapshot.sampleRecords.map((row, idx) => (
                                                        <tr key={idx} className="hover:bg-pink-50/30">
                                                            <td className="px-4 py-2.5 font-mono font-semibold text-zinc-900">
                                                                {row.referenceNumber}
                                                            </td>
                                                            <td className="px-4 py-2.5 text-zinc-700">{row.partyName}</td>
                                                            <td className="px-4 py-2.5 text-zinc-500">{row.date}</td>
                                                            <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                                                                {formatCurrency(row.amount)}
                                                            </td>
                                                            <td className="px-4 py-2.5 text-right text-pink-600 font-semibold tabular-nums">
                                                                {formatCurrency(row.secondaryAmount)}
                                                            </td>
                                                            <td className="px-4 py-2.5">
                                                                <span className="rounded-full border border-pink-200 bg-pink-50 px-2.5 py-0.5 text-[11px] font-medium text-pink-700">
                                                                    {row.status}
                                                                </span>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                )}
            </div>
        </MainLayout>
    );
}
