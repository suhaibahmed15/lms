import { useCallback, useEffect, useState } from "react";
import {
    Sparkles,
    AlertTriangle,
    CheckCircle2,
    FileSearch,
    ShieldAlert,
    Lightbulb,
    History,
    RefreshCw,
    Clock
} from "lucide-react";
import MainLayout from "../components/layout/MainLayout";
import { Button } from "../components/common";
import { getAllLoanApplications } from "../services/loanApplicationService";
import {
    analyzeLoanApplication,
    getApplicationAnalysisHistory,
    getRecentAnalyses
} from "../services/aiService";
import { getCurrentUser } from "../utils/auth";

const getRiskBadgeClass = (risk) => {
    const r = (risk || "").toLowerCase();
    if (r === "high") return "border-red-200 bg-red-50 text-red-700";
    if (r === "low") return "border-emerald-200 bg-emerald-50 text-emerald-700";
    return "border-amber-200 bg-amber-50 text-amber-700";
};

const formatCurrency = (val) =>
    Number(val || 0).toLocaleString("en-PK", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

export default function AIAnalysis() {
    const user = getCurrentUser();

    const [applications, setApplications] = useState([]);
    const [selectedAppId, setSelectedAppId] = useState("");
    const [currentAnalysis, setCurrentAnalysis] = useState(null);
    const [appHistory, setAppHistory] = useState([]);
    const [recentAnalyses, setRecentAnalyses] = useState([]);

    const [loadingApps, setLoadingApps] = useState(false);
    const [analyzing, setAnalyzing] = useState(false);
    const [loadingHistory, setLoadingHistory] = useState(false);
    const [error, setError] = useState("");

    const loadInitialData = useCallback(async () => {
        try {
            setLoadingApps(true);
            setError("");

            const [appsRes, recentRes] = await Promise.all([
                getAllLoanApplications({ pageNumber: 1, pageSize: 100 }),
                getRecentAnalyses().catch(() => ({ data: [] }))
            ]);

            const appList = Array.isArray(appsRes?.data)
                ? appsRes.data
                : Array.isArray(appsRes)
                    ? appsRes
                    : [];
            setApplications(appList);

            const recList = Array.isArray(recentRes?.data) ? recentRes.data : [];
            setRecentAnalyses(recList);

            if (appList.length > 0 && !selectedAppId) {
                setSelectedAppId(String(appList[0].id));
            }
        } catch (err) {
            setError(err.response?.data?.message || "Failed to load loan applications for analysis.");
        } finally {
            setLoadingApps(false);
        }
    }, [selectedAppId]);

    useEffect(() => {
        loadInitialData();
    }, [loadInitialData]);

    const loadAppHistory = useCallback(async (appId) => {
        if (!appId) {
            setAppHistory([]);
            return;
        }

        try {
            setLoadingHistory(true);
            const res = await getApplicationAnalysisHistory(Number(appId));
            const list = Array.isArray(res?.data) ? res.data : [];
            setAppHistory(list);
            if (list.length > 0) {
                setCurrentAnalysis(list[0]);
            } else {
                setCurrentAnalysis(null);
            }
        } catch {
            setAppHistory([]);
        } finally {
            setLoadingHistory(false);
        }
    }, []);

    useEffect(() => {
        if (selectedAppId) {
            loadAppHistory(selectedAppId);
        }
    }, [selectedAppId, loadAppHistory]);

    const handleRunAnalysis = async () => {
        if (!selectedAppId) return;

        try {
            setAnalyzing(true);
            setError("");

            const res = await analyzeLoanApplication(Number(selectedAppId));
            const result = res?.data || res;
            setCurrentAnalysis(result);

            const [histRes, recRes] = await Promise.all([
                getApplicationAnalysisHistory(Number(selectedAppId)).catch(() => ({ data: [] })),
                getRecentAnalyses().catch(() => ({ data: [] }))
            ]);
            setAppHistory(Array.isArray(histRes?.data) ? histRes.data : []);
            setRecentAnalyses(Array.isArray(recRes?.data) ? recRes.data : []);
        } catch (err) {
            setError(
                err.response?.data?.detail ||
                err.response?.data?.message ||
                "Unable to analyze loan application."
            );
        } finally {
            setAnalyzing(false);
        }
    };

    return (
        <MainLayout user={user}>
            <div className="space-y-6">
                {/* Header */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 flex items-center gap-2.5">
                            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-md shadow-pink-500/25">
                                <FileSearch size={19} />
                            </span>
                            <span>AI Loan Application Analysis</span>
                        </h1>
                        <p className="mt-1 text-sm text-zinc-500">
                            Analyze real SQL Server loan applications for risk factors, missing documentation, and underwriting guidance.
                        </p>
                    </div>
                </div>

                {/* Selection & Trigger Bar */}
                <div className="rounded-3xl border border-pink-100 bg-white p-6 shadow-xl shadow-pink-500/5 space-y-4">
                    <div className="flex flex-col gap-4 md:flex-row md:items-end">
                        <div className="flex-1">
                            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 mb-2">
                                Select Authorized Loan Application
                            </label>
                            <select
                                value={selectedAppId}
                                onChange={(e) => setSelectedAppId(e.target.value)}
                                disabled={loadingApps || analyzing}
                                className="w-full rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm text-zinc-900 focus:border-pink-500 focus:outline-none"
                            >
                                {applications.length === 0 ? (
                                    <option value="">No loan applications available in your scope</option>
                                ) : (
                                    applications.map((app) => (
                                        <option key={app.id} value={app.id}>
                                            {app.applicationNumber} — {app.applicantName} | {app.loanTypeName} | PKR {formatCurrency(app.requestedAmount)} ({app.statusName})
                                        </option>
                                    ))
                                )}
                            </select>
                        </div>

                        <div className="flex items-center gap-2">
                            <Button
                                type="button"
                                variant="secondary"
                                icon={RefreshCw}
                                onClick={loadInitialData}
                                disabled={loadingApps || analyzing}
                            >
                                Refresh
                            </Button>
                            <Button
                                type="button"
                                variant="primary"
                                icon={Sparkles}
                                loading={analyzing}
                                loadingText="Analyzing..."
                                disabled={!selectedAppId || loadingApps}
                                onClick={handleRunAnalysis}
                                className="bg-gradient-to-r from-pink-500 to-rose-600 text-white shadow-lg shadow-pink-500/25"
                            >
                                Run AI Analysis
                            </Button>
                        </div>
                    </div>

                    <p className="text-[11px] text-zinc-500">
                        Advisory notice: AI risk analysis supports human underwriters and never automatically approves or rejects any application.
                    </p>
                </div>

                {error && (
                    <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700 flex items-start gap-2.5">
                        <AlertTriangle size={18} className="shrink-0 mt-0.5 text-red-600" />
                        <div>
                            <p className="font-semibold">Analysis Error</p>
                            <p className="mt-0.5 text-xs">{error}</p>
                        </div>
                    </div>
                )}

                {loadingHistory && !currentAnalysis && (
                    <div className="rounded-2xl border border-pink-100 bg-white p-8 text-center text-sm text-zinc-500">
                        Loading saved AI analyses...
                    </div>
                )}

                {/* Active Analysis Result */}
                {currentAnalysis && (
                    <div className="space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-pink-200 bg-pink-50/50 px-5 py-3.5 text-xs">
                            <div className="flex flex-wrap items-center gap-3">
                                <span className="font-bold text-zinc-900">
                                    {currentAnalysis.applicationNumber} — {currentAnalysis.applicantName}
                                </span>
                                <span className="rounded-full border border-pink-200 bg-white px-2.5 py-0.5 font-semibold text-zinc-700">
                                    {currentAnalysis.loanTypeName} • PKR {formatCurrency(currentAnalysis.requestedAmount)} / {currentAnalysis.requestedTermMonths} mos
                                </span>
                                <span className={`rounded-full border px-3 py-0.5 font-bold ${getRiskBadgeClass(currentAnalysis.overallRiskLevel)}`}>
                                    Overall Risk: {currentAnalysis.overallRiskLevel}
                                </span>
                            </div>
                            <div className="flex items-center gap-3 text-zinc-500">
                                <span>Model: {currentAnalysis.modelName}</span>
                                <span className="flex items-center gap-1">
                                    <Clock size={12} /> {new Date(currentAnalysis.generatedAt).toLocaleString()}
                                </span>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                            <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-sm">
                                <h2 className="text-xs font-bold uppercase tracking-wider text-pink-700 mb-2">
                                    Application Overview
                                </h2>
                                <p className="text-sm text-zinc-800 leading-relaxed whitespace-pre-line">
                                    {currentAnalysis.applicationOverview}
                                </p>
                            </div>

                            <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-sm">
                                <h2 className="text-xs font-bold uppercase tracking-wider text-pink-700 mb-2">
                                    Financial Assessment
                                </h2>
                                <p className="text-sm text-zinc-800 leading-relaxed whitespace-pre-line">
                                    {currentAnalysis.financialAssessment}
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                            <div className="rounded-2xl border border-red-200 bg-white p-5 shadow-sm">
                                <h3 className="text-xs font-bold uppercase tracking-wider text-red-700 mb-3 flex items-center gap-1.5">
                                    <ShieldAlert size={15} /> Risk Factors
                                </h3>
                                <ul className="space-y-2 text-xs text-zinc-700 leading-relaxed">
                                    {(currentAnalysis.riskFactors || []).map((item, idx) => (
                                        <li key={idx} className="flex items-start gap-2">
                                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" />
                                            <span>{item}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
                                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-700 mb-3 flex items-center gap-1.5">
                                    <AlertTriangle size={15} /> Missing Information
                                </h3>
                                <ul className="space-y-2 text-xs text-zinc-700 leading-relaxed">
                                    {(currentAnalysis.missingInformation || []).map((item, idx) => (
                                        <li key={idx} className="flex items-start gap-2">
                                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                                            <span>{item}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
                                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 mb-3 flex items-center gap-1.5">
                                    <Lightbulb size={15} /> Recommendations
                                </h3>
                                <ul className="space-y-2 text-xs text-zinc-700 leading-relaxed">
                                    {(currentAnalysis.recommendations || []).map((item, idx) => (
                                        <li key={idx} className="flex items-start gap-2">
                                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                                            <span>{item}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    </div>
                )}

                {/* Saved Analysis History */}
                <div className="rounded-3xl border border-pink-100 bg-white p-5 shadow-sm space-y-4">
                    <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                        <History size={16} className="text-pink-600" />
                        <span>
                            {appHistory.length > 0
                                ? `Saved Analyses for Selected Application (${appHistory.length})`
                                : `Recent Authorized Analyses (${recentAnalyses.length})`}
                        </span>
                    </h3>

                    {(appHistory.length > 0 ? appHistory : recentAnalyses).length === 0 ? (
                        <p className="text-xs text-zinc-500">
                            No saved AI analyses yet. Select a loan application above and click Run AI Analysis.
                        </p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead>
                                    <tr className="border-b border-pink-100 text-[11px] font-bold uppercase text-zinc-500">
                                        <th className="px-3 py-2.5">Application #</th>
                                        <th className="px-3 py-2.5">Applicant</th>
                                        <th className="px-3 py-2.5">Risk Level</th>
                                        <th className="px-3 py-2.5">Analyzed By</th>
                                        <th className="px-3 py-2.5">Generated At</th>
                                        <th className="px-3 py-2.5 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-pink-50">
                                    {(appHistory.length > 0 ? appHistory : recentAnalyses).map((item) => (
                                        <tr key={item.id} className="hover:bg-pink-50/30">
                                            <td className="px-3 py-2.5 font-mono font-semibold text-zinc-900">
                                                {item.applicationNumber}
                                            </td>
                                            <td className="px-3 py-2.5 text-zinc-700">{item.applicantName}</td>
                                            <td className="px-3 py-2.5">
                                                <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${getRiskBadgeClass(item.overallRiskLevel)}`}>
                                                    {item.overallRiskLevel}
                                                </span>
                                            </td>
                                            <td className="px-3 py-2.5 text-zinc-600">{item.analyzedByName || "Staff"}</td>
                                            <td className="px-3 py-2.5 text-zinc-500">
                                                {new Date(item.generatedAt).toLocaleString()}
                                            </td>
                                            <td className="px-3 py-2.5 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => setCurrentAnalysis(item)}
                                                    className="inline-flex items-center gap-1 rounded-lg border border-pink-200 bg-pink-50 px-2.5 py-1 text-[11px] font-semibold text-pink-700 hover:bg-pink-100"
                                                >
                                                    <CheckCircle2 size={12} /> View
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </MainLayout>
    );
}
