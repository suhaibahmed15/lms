import { useCallback, useEffect, useState } from "react";
import {
    Activity,
    Cpu,
    Users,
    Layers,
    Calendar,
    RefreshCw,
    AlertTriangle,
    ArrowUpRight,
    ArrowDownRight
} from "lucide-react";
import MainLayout from "../components/layout/MainLayout";
import { Button } from "../components/common";
import { getTokenUsageDashboard } from "../services/aiService";
import { getCurrentUser } from "../utils/auth";

const formatInt = (n) => Number(n || 0).toLocaleString("en-US");

export default function AITokenUsage() {
    const user = getCurrentUser();

    const [dashboard, setDashboard] = useState(null);
    const [featureKey, setFeatureKey] = useState("");
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const fetchUsage = useCallback(async () => {
        try {
            setLoading(true);
            setError("");
            const res = await getTokenUsageDashboard({
                featureKey: featureKey || undefined,
                fromDate: fromDate || undefined,
                toDate: toDate || undefined,
                limit: 100
            });
            setDashboard(res?.data || res);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load AI token usage audit. Administrator access required."
            );
        } finally {
            setLoading(false);
        }
    }, [featureKey, fromDate, toDate]);

    useEffect(() => {
        fetchUsage();
    }, [fetchUsage]);

    return (
        <MainLayout user={user}>
            <div className="space-y-6">
                {/* Header */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 flex items-center gap-2.5">
                            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-md shadow-pink-500/25">
                                <Cpu size={19} />
                            </span>
                            <span>AI Token Usage Audit</span>
                        </h1>
                        <p className="mt-1 text-sm text-zinc-500">
                            Administrator tracking of real Groq API input, output, and total tokens recorded in <code>AITokenUsageLogs</code>.
                        </p>
                    </div>

                    <Button
                        variant="secondary"
                        size="sm"
                        icon={RefreshCw}
                        onClick={fetchUsage}
                        loading={loading}
                    >
                        Refresh
                    </Button>
                </div>

                {/* Filters */}
                <div className="rounded-2xl border border-pink-100 bg-white p-4 flex flex-wrap items-end gap-4 shadow-sm">
                    <div>
                        <label className="block text-xs font-semibold text-zinc-600 mb-1">AI Feature</label>
                        <select
                            value={featureKey}
                            onChange={(e) => setFeatureKey(e.target.value)}
                            className="rounded-xl border border-pink-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none"
                        >
                            <option value="">All Features</option>
                            <option value="LOAN_ANALYSIS">LOAN_ANALYSIS</option>
                            <option value="REPORT_SUMMARY">REPORT_SUMMARY</option>
                            <option value="LOAN_ASSISTANT">LOAN_ASSISTANT</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-zinc-600 mb-1">From Date</label>
                        <input
                            type="date"
                            value={fromDate}
                            onChange={(e) => setFromDate(e.target.value)}
                            className="rounded-xl border border-pink-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-zinc-600 mb-1">To Date</label>
                        <input
                            type="date"
                            value={toDate}
                            onChange={(e) => setToDate(e.target.value)}
                            className="rounded-xl border border-pink-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none"
                        />
                    </div>
                </div>

                {error && (
                    <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700 flex items-center gap-2">
                        <AlertTriangle size={18} className="shrink-0 text-red-600" />
                        <span>{error}</span>
                    </div>
                )}

                {dashboard && (
                    <>
                        {/* Top KPI Cards */}
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-sm">
                                <div className="flex items-center justify-between text-xs font-bold uppercase text-zinc-500">
                                    <span>Total Tokens</span>
                                    <Cpu size={17} className="text-pink-600" />
                                </div>
                                <p className="mt-2 text-2xl font-black text-pink-600 font-mono">
                                    {formatInt(dashboard.totalTokens)}
                                </p>
                                <p className="mt-1 text-xs text-zinc-500">Combined prompt + completion</p>
                            </div>

                            <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-sm">
                                <div className="flex items-center justify-between text-xs font-bold uppercase text-zinc-500">
                                    <span>Input Tokens</span>
                                    <ArrowUpRight size={17} className="text-sky-600" />
                                </div>
                                <p className="mt-2 text-2xl font-black text-zinc-900 font-mono">
                                    {formatInt(dashboard.totalInputTokens)}
                                </p>
                                <p className="mt-1 text-xs text-zinc-500">Prompt &amp; database context</p>
                            </div>

                            <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-sm">
                                <div className="flex items-center justify-between text-xs font-bold uppercase text-zinc-500">
                                    <span>Output Tokens</span>
                                    <ArrowDownRight size={17} className="text-emerald-600" />
                                </div>
                                <p className="mt-2 text-2xl font-black text-zinc-900 font-mono">
                                    {formatInt(dashboard.totalOutputTokens)}
                                </p>
                                <p className="mt-1 text-xs text-zinc-500">Generated AI responses</p>
                            </div>

                            <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-sm">
                                <div className="flex items-center justify-between text-xs font-bold uppercase text-zinc-500">
                                    <span>Successful Requests</span>
                                    <Activity size={17} className="text-rose-600" />
                                </div>
                                <p className="mt-2 text-2xl font-black text-zinc-900 font-mono">
                                    {formatInt(dashboard.totalRequests)}
                                </p>
                                <p className="mt-1 text-xs text-zinc-500">Audited AI invocations</p>
                            </div>
                        </div>

                        {/* Breakdowns: By User, By Feature, By Date */}
                        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                            <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-sm">
                                <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-700 mb-3 flex items-center gap-1.5">
                                    <Users size={15} className="text-pink-600" /> Usage by User
                                </h2>
                                {dashboard.usageByUser?.length === 0 ? (
                                    <p className="text-xs text-zinc-400">No usage records.</p>
                                ) : (
                                    <div className="space-y-2.5">
                                        {dashboard.usageByUser.map((u) => (
                                            <div key={u.userId} className="flex items-center justify-between rounded-xl border border-pink-50 bg-pink-50/20 px-3 py-2 text-xs">
                                                <div>
                                                    <p className="font-semibold text-zinc-900">{u.userName}</p>
                                                    <p className="text-[11px] text-zinc-500">{u.roleName} • {u.requestsCount} reqs</p>
                                                </div>
                                                <span className="font-mono font-bold text-pink-600">
                                                    {formatInt(u.totalTokens)}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-sm">
                                <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-700 mb-3 flex items-center gap-1.5">
                                    <Layers size={15} className="text-pink-600" /> Usage by Feature
                                </h2>
                                {dashboard.usageByFeature?.length === 0 ? (
                                    <p className="text-xs text-zinc-400">No usage records.</p>
                                ) : (
                                    <div className="space-y-2.5">
                                        {dashboard.usageByFeature.map((f) => (
                                            <div key={f.featureKey} className="flex items-center justify-between rounded-xl border border-pink-50 bg-pink-50/20 px-3 py-2 text-xs">
                                                <div>
                                                    <p className="font-mono font-semibold text-zinc-900">{f.featureKey}</p>
                                                    <p className="text-[11px] text-zinc-500">
                                                        In: {formatInt(f.inputTokens)} | Out: {formatInt(f.outputTokens)} ({f.requestsCount} reqs)
                                                    </p>
                                                </div>
                                                <span className="font-mono font-bold text-pink-600">
                                                    {formatInt(f.totalTokens)}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-sm">
                                <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-700 mb-3 flex items-center gap-1.5">
                                    <Calendar size={15} className="text-pink-600" /> Usage by Date
                                </h2>
                                {dashboard.usageByDate?.length === 0 ? (
                                    <p className="text-xs text-zinc-400">No usage records.</p>
                                ) : (
                                    <div className="space-y-2.5">
                                        {dashboard.usageByDate.map((d) => (
                                            <div key={d.date} className="flex items-center justify-between rounded-xl border border-pink-50 bg-pink-50/20 px-3 py-2 text-xs">
                                                <div>
                                                    <p className="font-mono font-semibold text-zinc-900">{d.date}</p>
                                                    <p className="text-[11px] text-zinc-500">{d.requestsCount} requests</p>
                                                </div>
                                                <span className="font-mono font-bold text-pink-600">
                                                    {formatInt(d.totalTokens)}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Individual Usage History Table */}
                        <div className="overflow-hidden rounded-2xl border border-pink-100 bg-white shadow-sm">
                            <div className="border-b border-pink-100 bg-pink-50/30 px-5 py-3">
                                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                                    Individual Token Audit History ({dashboard.recentLogs?.length || 0})
                                </h3>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-pink-100 text-[11px] font-bold uppercase text-zinc-500">
                                            <th className="px-4 py-3">Timestamp</th>
                                            <th className="px-4 py-3">User</th>
                                            <th className="px-4 py-3">Feature</th>
                                            <th className="px-4 py-3">Model</th>
                                            <th className="px-4 py-3 text-right">Input</th>
                                            <th className="px-4 py-3 text-right">Output</th>
                                            <th className="px-4 py-3 text-right">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-pink-50 tabular-nums">
                                        {(dashboard.recentLogs || []).length === 0 ? (
                                            <tr>
                                                <td colSpan={7} className="py-8 text-center text-zinc-400">
                                                    No AI token usage recorded yet.
                                                </td>
                                            </tr>
                                        ) : (
                                            dashboard.recentLogs.map((log) => (
                                                <tr key={log.id} className="hover:bg-pink-50/30">
                                                    <td className="px-4 py-2.5 text-zinc-500">
                                                        {new Date(log.createdAt).toLocaleString()}
                                                    </td>
                                                    <td className="px-4 py-2.5">
                                                        <span className="font-semibold text-zinc-900">{log.userName}</span>
                                                        <span className="ml-1.5 text-[10px] text-zinc-400">({log.userRole})</span>
                                                    </td>
                                                    <td className="px-4 py-2.5 font-mono text-pink-700 font-semibold">
                                                        {log.featureKey}
                                                    </td>
                                                    <td className="px-4 py-2.5 font-mono text-zinc-600">{log.modelName}</td>
                                                    <td className="px-4 py-2.5 text-right text-zinc-700">{formatInt(log.inputTokens)}</td>
                                                    <td className="px-4 py-2.5 text-right text-zinc-700">{formatInt(log.outputTokens)}</td>
                                                    <td className="px-4 py-2.5 text-right font-bold text-pink-600">{formatInt(log.totalTokens)}</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </MainLayout>
    );
}
