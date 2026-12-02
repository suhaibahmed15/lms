import { useCallback, useEffect, useState } from "react";
import {
    Plus,
    Edit3,
    RefreshCw,
    ShieldCheck,
    Clock,
    Percent,
    CheckCircle2,
    XCircle,
    Calendar
} from "lucide-react";

import MainLayout from "../components/layout/MainLayout";
import { Button, Input, Modal, Form } from "../components/common";
import {
    getLatePaymentPolicies,
    createLatePaymentPolicy,
    updateLatePaymentPolicy
} from "../services/latePaymentService";
import { getMyRole } from "../services/roleService";
import { getEffectivePermissionsByUser } from "../services/permissionService";
import { getCurrentUser, getUserId } from "../utils/auth";

const toDateInput = (value) => {
    if (!value) return "";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    return d.toISOString().slice(0, 10);
};

export default function LatePaymentPolicies() {
    const currentUser = getCurrentUser();

    const [policies, setPolicies] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [canManage, setCanManage] = useState(false);

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingPolicy, setEditingPolicy] = useState(null);
    const [modalError, setModalError] = useState("");

    const [formData, setFormData] = useState({
        policyName: "",
        gracePeriodDays: 7,
        initialPenaltyPercentage: 2.0,
        monthlyPenaltyPercentage: 0.5,
        initialPenaltyFrequency: "OncePerInstallment",
        monthlyPenaltyFrequency: "OncePerOverdueMonth",
        isCompounding: false,
        isActive: true,
        effectiveFrom: new Date().toISOString().slice(0, 10),
        effectiveTo: ""
    });

    const loadPermissionsAndData = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const userId = getUserId();
            if (userId) {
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

                setCanManage(
                    roleKey === "ADMIN" ||
                    roleKey === "MANAGER" ||
                    permKeys.includes("LATE_POLICY_MANAGE")
                );
            }

            const res = await getLatePaymentPolicies();
            const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
            setPolicies(list);
        } catch (err) {
            setError(err.response?.data?.message || "Unable to load late payment policies.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadPermissionsAndData();
    }, [loadPermissionsAndData]);

    const openCreateModal = () => {
        setEditingPolicy(null);
        setModalError("");
        setFormData({
            policyName: "",
            gracePeriodDays: 7,
            initialPenaltyPercentage: 2.0,
            monthlyPenaltyPercentage: 0.5,
            initialPenaltyFrequency: "OncePerInstallment",
            monthlyPenaltyFrequency: "OncePerOverdueMonth",
            isCompounding: false,
            isActive: true,
            effectiveFrom: new Date().toISOString().slice(0, 10),
            effectiveTo: ""
        });
        setIsModalOpen(true);
    };

    const openEditModal = (policy) => {
        setEditingPolicy(policy);
        setModalError("");
        setFormData({
            policyName: policy.policyName || "",
            gracePeriodDays: policy.gracePeriodDays ?? 7,
            initialPenaltyPercentage: policy.initialPenaltyPercentage ?? 2.0,
            monthlyPenaltyPercentage: policy.monthlyPenaltyPercentage ?? 0.5,
            initialPenaltyFrequency: policy.initialPenaltyFrequency || "OncePerInstallment",
            monthlyPenaltyFrequency: policy.monthlyPenaltyFrequency || "OncePerOverdueMonth",
            isCompounding: false,
            isActive: Boolean(policy.isActive),
            effectiveFrom: toDateInput(policy.effectiveFrom),
            effectiveTo: toDateInput(policy.effectiveTo)
        });
        setIsModalOpen(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            setSaving(true);
            setModalError("");
            setSuccess("");

            const payload = {
                policyName: formData.policyName.trim(),
                gracePeriodDays: Number(formData.gracePeriodDays),
                initialPenaltyPercentage: Number(formData.initialPenaltyPercentage),
                monthlyPenaltyPercentage: Number(formData.monthlyPenaltyPercentage),
                initialPenaltyFrequency: formData.initialPenaltyFrequency.trim() || "OncePerInstallment",
                monthlyPenaltyFrequency: formData.monthlyPenaltyFrequency.trim() || "OncePerOverdueMonth",
                isCompounding: false,
                isActive: Boolean(formData.isActive),
                effectiveFrom: formData.effectiveFrom,
                effectiveTo: formData.effectiveTo ? formData.effectiveTo : null
            };

            if (editingPolicy) {
                await updateLatePaymentPolicy(editingPolicy.id, payload);
                setSuccess("Late payment policy updated successfully. Historical penalty transactions keep their original rates.");
            } else {
                await createLatePaymentPolicy(payload);
                setSuccess("Late payment policy created successfully.");
            }

            setIsModalOpen(false);
            await loadPermissionsAndData();
        } catch (err) {
            setModalError(err.response?.data?.message || "Failed to save late payment policy.");
        } finally {
            setSaving(false);
        }
    };

    const handleToggleActive = async (policy) => {
        try {
            setError("");
            setSuccess("");
            await updateLatePaymentPolicy(policy.id, {
                policyName: policy.policyName,
                gracePeriodDays: policy.gracePeriodDays,
                initialPenaltyPercentage: policy.initialPenaltyPercentage,
                monthlyPenaltyPercentage: policy.monthlyPenaltyPercentage,
                initialPenaltyFrequency: policy.initialPenaltyFrequency,
                monthlyPenaltyFrequency: policy.monthlyPenaltyFrequency,
                isCompounding: false,
                isActive: !policy.isActive,
                effectiveFrom: toDateInput(policy.effectiveFrom),
                effectiveTo: policy.effectiveTo ? toDateInput(policy.effectiveTo) : null
            });
            setSuccess(`Policy "${policy.policyName}" ${!policy.isActive ? "enabled" : "disabled"} successfully.`);
            await loadPermissionsAndData();
        } catch (err) {
            setError(err.response?.data?.message || "Failed to update policy status.");
        }
    };

    const activePolicy = policies.find((p) => p.isActive);

    return (
        <MainLayout user={currentUser}>
            <div className="space-y-6">
                {/* Header */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 flex items-center gap-2">
                            <span>Late Payment Policies</span>
                            <span className="rounded-full bg-pink-100 px-2.5 py-0.5 text-xs font-semibold text-pink-700">
                                Penalty Rules
                            </span>
                        </h1>
                        <p className="mt-1 text-sm text-zinc-500">
                            Configure grace periods, one-time initial late fees, monthly penalty rates, and policy effective windows.
                        </p>
                    </div>

                    <div className="flex items-center gap-3">
                        <Button variant="secondary" icon={RefreshCw} onClick={loadPermissionsAndData} loading={loading}>
                            Refresh
                        </Button>
                        {canManage && (
                            <Button icon={Plus} onClick={openCreateModal}>
                                New Policy
                            </Button>
                        )}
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

                {/* Active Policy KPI Cards */}
                {activePolicy && (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                        <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-sm">
                            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-zinc-500">
                                <span>Grace Period</span>
                                <Clock size={16} className="text-pink-600" />
                            </div>
                            <p className="mt-2 text-2xl font-bold text-zinc-900">
                                {activePolicy.gracePeriodDays} Days
                            </p>
                            <p className="mt-1 text-xs text-zinc-500">No fees during grace window</p>
                        </div>

                        <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-sm">
                            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-zinc-500">
                                <span>Initial Late Fee</span>
                                <Percent size={16} className="text-pink-600" />
                            </div>
                            <p className="mt-2 text-2xl font-bold text-pink-600">
                                {Number(activePolicy.initialPenaltyPercentage).toFixed(2)}%
                            </p>
                            <p className="mt-1 text-xs text-zinc-500">{activePolicy.initialPenaltyFrequency}</p>
                        </div>

                        <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-sm">
                            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-zinc-500">
                                <span>Monthly Penalty</span>
                                <Calendar size={16} className="text-amber-600" />
                            </div>
                            <p className="mt-2 text-2xl font-bold text-amber-600">
                                {Number(activePolicy.monthlyPenaltyPercentage).toFixed(2)}%
                            </p>
                            <p className="mt-1 text-xs text-zinc-500">{activePolicy.monthlyPenaltyFrequency}</p>
                        </div>

                        <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-sm">
                            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-zinc-500">
                                <span>Compounding</span>
                                <ShieldCheck size={16} className="text-emerald-600" />
                            </div>
                            <p className="mt-2 text-2xl font-bold text-emerald-700">
                                {activePolicy.isCompounding ? "Enabled" : "Disabled"}
                            </p>
                            <p className="mt-1 text-xs text-zinc-500">Calculated on unpaid principal+interest only</p>
                        </div>
                    </div>
                )}

                {/* Policy History Table */}
                <div className="overflow-hidden rounded-2xl border border-pink-100 bg-white shadow-sm">
                    <div className="border-b border-pink-100 bg-pink-50/40 px-6 py-4 flex items-center justify-between">
                        <h2 className="text-sm font-semibold text-zinc-900">Policy Configuration History</h2>
                        <span className="text-xs text-zinc-500">{policies.length} policy record(s)</span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-pink-100 bg-pink-50/30 text-xs uppercase tracking-wider text-zinc-500">
                                <tr>
                                    <th className="px-5 py-3.5">Policy Name</th>
                                    <th className="px-5 py-3.5">Grace Period</th>
                                    <th className="px-5 py-3.5">Initial Fee</th>
                                    <th className="px-5 py-3.5">Monthly Fee</th>
                                    <th className="px-5 py-3.5">Effective From</th>
                                    <th className="px-5 py-3.5">Effective To</th>
                                    <th className="px-5 py-3.5">Status</th>
                                    {canManage && <th className="px-5 py-3.5 text-right">Actions</th>}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-pink-50">
                                {loading ? (
                                    <tr>
                                        <td colSpan={canManage ? 8 : 7} className="py-12 text-center text-zinc-500">
                                            Loading policies...
                                        </td>
                                    </tr>
                                ) : policies.length === 0 ? (
                                    <tr>
                                        <td colSpan={canManage ? 8 : 7} className="py-12 text-center text-zinc-500">
                                            No late payment policies configured.
                                        </td>
                                    </tr>
                                ) : (
                                    policies.map((p) => (
                                        <tr key={p.id} className="hover:bg-pink-50/30 transition">
                                            <td className="px-5 py-4">
                                                <p className="font-semibold text-zinc-900">{p.policyName}</p>
                                                <p className="text-xs text-zinc-400">
                                                    {p.initialPenaltyFrequency} / {p.monthlyPenaltyFrequency}
                                                </p>
                                            </td>
                                            <td className="px-5 py-4 font-medium text-zinc-700">{p.gracePeriodDays} days</td>
                                            <td className="px-5 py-4 font-semibold text-pink-600">
                                                {Number(p.initialPenaltyPercentage).toFixed(2)}%
                                            </td>
                                            <td className="px-5 py-4 font-semibold text-amber-600">
                                                {Number(p.monthlyPenaltyPercentage).toFixed(2)}%
                                            </td>
                                            <td className="px-5 py-4 text-zinc-600">
                                                {p.effectiveFrom ? new Date(p.effectiveFrom).toLocaleDateString() : "—"}
                                            </td>
                                            <td className="px-5 py-4 text-zinc-600">
                                                {p.effectiveTo ? new Date(p.effectiveTo).toLocaleDateString() : "Open-ended"}
                                            </td>
                                            <td className="px-5 py-4">
                                                {p.isActive ? (
                                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                                                        <CheckCircle2 size={12} /> Active
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 border border-zinc-200 px-2.5 py-0.5 text-xs font-semibold text-zinc-600">
                                                        <XCircle size={12} /> Inactive
                                                    </span>
                                                )}
                                            </td>
                                            {canManage && (
                                                <td className="px-5 py-4 text-right">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <Button
                                                            size="sm"
                                                            variant="secondary"
                                                            icon={Edit3}
                                                            onClick={() => openEditModal(p)}
                                                        >
                                                            Edit
                                                        </Button>
                                                        <Button
                                                            size="sm"
                                                            variant={p.isActive ? "danger" : "primary"}
                                                            onClick={() => handleToggleActive(p)}
                                                        >
                                                            {p.isActive ? "Disable" : "Enable"}
                                                        </Button>
                                                    </div>
                                                </td>
                                            )}
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Create / Edit Modal */}
                <Modal
                    isOpen={isModalOpen}
                    onClose={() => !saving && setIsModalOpen(false)}
                    title={editingPolicy ? "Update Late Payment Policy" : "Create Late Payment Policy"}
                    subtitle="Configure grace period and non-compounding penalty rates. Already-generated transactions are never altered retroactively."
                    maxWidth="xl"
                >
                    <Form onSubmit={handleSubmit} error={modalError}>
                        <Input
                            label="Policy Name"
                            name="policyName"
                            value={formData.policyName}
                            onChange={(e) => setFormData({ ...formData, policyName: e.target.value })}
                            placeholder="e.g. Standard 7-Day Grace Late Payment Policy"
                            required
                        />

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <Input
                                label="Grace Period (Days)"
                                name="gracePeriodDays"
                                type="number"
                                min="0"
                                max="90"
                                value={formData.gracePeriodDays}
                                onChange={(e) => setFormData({ ...formData, gracePeriodDays: e.target.value })}
                                required
                            />
                            <Input
                                label="Initial Late Fee (%)"
                                name="initialPenaltyPercentage"
                                type="number"
                                step="0.01"
                                min="0"
                                max="100"
                                value={formData.initialPenaltyPercentage}
                                onChange={(e) => setFormData({ ...formData, initialPenaltyPercentage: e.target.value })}
                                required
                            />
                            <Input
                                label="Monthly Penalty (%)"
                                name="monthlyPenaltyPercentage"
                                type="number"
                                step="0.01"
                                min="0"
                                max="100"
                                value={formData.monthlyPenaltyPercentage}
                                onChange={(e) => setFormData({ ...formData, monthlyPenaltyPercentage: e.target.value })}
                                required
                            />
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <Input
                                label="Effective From"
                                name="effectiveFrom"
                                type="date"
                                value={formData.effectiveFrom}
                                onChange={(e) => setFormData({ ...formData, effectiveFrom: e.target.value })}
                                required
                            />
                            <Input
                                label="Effective To (Optional)"
                                name="effectiveTo"
                                type="date"
                                value={formData.effectiveTo}
                                onChange={(e) => setFormData({ ...formData, effectiveTo: e.target.value })}
                            />
                        </div>

                        <div className="flex items-center justify-between rounded-xl border border-pink-100 bg-pink-50/40 px-4 py-3">
                            <div>
                                <p className="text-sm font-semibold text-zinc-900">Policy Active Status</p>
                                <p className="text-xs text-zinc-500">
                                    Only one active policy can apply to a given effective date range. Compounding is strictly disabled.
                                </p>
                            </div>
                            <label className="inline-flex items-center gap-2 text-sm font-medium text-zinc-800 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={formData.isActive}
                                    onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                                    className="h-4 w-4 rounded border-pink-300 text-pink-600 focus:ring-pink-500"
                                />
                                <span>Active</span>
                            </label>
                        </div>

                        <div className="flex justify-end gap-3 pt-4 border-t border-pink-100">
                            <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)} disabled={saving}>
                                Cancel
                            </Button>
                            <Button type="submit" loading={saving} loadingText="Saving...">
                                {editingPolicy ? "Save Changes" : "Create Policy"}
                            </Button>
                        </div>
                    </Form>
                </Modal>
            </div>
        </MainLayout>
    );
}
