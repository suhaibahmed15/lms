import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import MainLayout from "../components/layout/MainLayout";
import {
    getAllLoanApplications,
} from "../services/loanApplicationService";

import {
    createLoanGuarantor,
    getGuarantorsByApplication,
    updateLoanGuarantor,
    deleteLoanGuarantor,
    verifyLoanGuarantor,
    rejectLoanGuarantor,
} from "../services/loanGuarantorService";

import { getMyRole } from "../services/roleService";
import { getEffectivePermissionsByUser } from "../services/permissionService";
import { getCurrentUser, getUserId } from "../utils/auth";

import LoanGuarantorModal from "../modals/loanGuarantors/LoanGuarantorModal";
import LoanGuarantorTable from "../modals/loanGuarantors/LoanGuarantorTable";

function LoanGuarantors() {
    const [searchParams] = useSearchParams();
    const urlAppId = searchParams.get("applicationId");
    const autoOpen = searchParams.get("autoOpen") === "true";

    const [applications, setApplications] = useState([]);
    const [guarantors, setGuarantors] = useState([]);

    const [selectedApplicationId, setSelectedApplicationId] = useState("");

    const [loading, setLoading] = useState(true);
    const [tableLoading, setTableLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    const [modalOpen, setModalOpen] = useState(false);
    const [selectedGuarantor, setSelectedGuarantor] = useState(null);

    const [roleKey, setRoleKey] = useState("");
    const [permissionKeys, setPermissionKeys] = useState([]);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const currentUser = getCurrentUser();
    const userId = getUserId();

    const hasPermission = (permissionKey) =>
        roleKey === "ADMIN" || permissionKeys.includes(permissionKey);

    const canView = hasPermission("LOAN_APPLICATION_VIEW");

    const canManage =
        hasPermission("LOAN_APPLICATION_CREATE") &&
        (roleKey === "CUSTOMER" || roleKey === "ADMIN");

    const canReview =
        hasPermission("LOAN_APPLICATION_REVIEW") &&
        ["ADMIN", "MANAGER", "OFFICER", "LOAN_OFFICER"].includes(roleKey);

    const getErrorMessage = (err) => {
        return (
            err.response?.data?.message ||
            err.response?.data?.title ||
            err.message ||
            "Something went wrong."
        );
    };

    const loadInitialData = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            if (!userId) {
                setError("Unable to identify the logged-in user. Please log in again.");
                return;
            }

            const [roleResponse, permissionResponse] = await Promise.all([
                getMyRole(),
                getEffectivePermissionsByUser(userId),
            ]);

            const role = roleResponse?.data || roleResponse;

            const roleName =
                role?.key ||
                role?.roleKey ||
                role?.name ||
                role?.roleName ||
                "";

            const permissions = Array.isArray(permissionResponse)
                ? permissionResponse
                : permissionResponse?.data || [];

            const keys = permissions
                .map((permission) =>
                    typeof permission === "string"
                        ? permission
                        : permission.permissionKey ||
                          permission.key ||
                          permission.name
                )
                .filter(Boolean)
                .map((key) => key.toUpperCase());

            setRoleKey(roleName.toUpperCase());
            setPermissionKeys(keys);

            if (!keys.includes("LOAN_APPLICATION_VIEW")) {
                setError("You do not have permission to view loan guarantors.");
                return;
            }

            const applicationResponse = await getAllLoanApplications({
                pageNumber: 1,
                pageSize: 100,
            });

            const applicationList = Array.isArray(applicationResponse)
                ? applicationResponse
                : applicationResponse?.data || [];

            setApplications(applicationList);

            if (urlAppId) {
                setSelectedApplicationId(String(urlAppId));
                if (autoOpen) {
                    setSelectedGuarantor(null);
                    setModalOpen(true);
                }
            } else if (applicationList.length > 0) {
                setSelectedApplicationId(
                    String(applicationList[0].id)
                );
            }
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    }, [userId, urlAppId, autoOpen]);

    const loadGuarantors = useCallback(async (applicationId) => {
        setTableLoading(true);
        setError("");

        try {
            const response = await getGuarantorsByApplication(applicationId);

            const data = Array.isArray(response)
                ? response
                : response?.data || [];

            setGuarantors(data);
        } catch (err) {
            setGuarantors([]);
            setError(getErrorMessage(err));
        } finally {
            setTableLoading(false);
        }
    }, []);

    useEffect(() => {
        loadInitialData();
    }, [loadInitialData]);

    useEffect(() => {
        if (selectedApplicationId && canView) {
            loadGuarantors(selectedApplicationId);
        } else {
            setGuarantors([]);
        }
    }, [selectedApplicationId, canView, loadGuarantors]);

    const openAddModal = () => {
        setSelectedGuarantor(null);
        setModalOpen(true);
    };

    const openEditModal = (guarantor) => {
        setSelectedGuarantor(guarantor);
        setModalOpen(true);
    };

    const closeModal = () => {
        if (saving) return;

        setModalOpen(false);
        setSelectedGuarantor(null);
    };

    const handleSave = async (formData) => {
        if (!selectedApplicationId) {
            setError("Please select a loan application first.");
            return;
        }

        setSaving(true);
        setError("");
        setSuccess("");

        try {
            if (selectedGuarantor) {
                await updateLoanGuarantor(
                    selectedGuarantor.id,
                    formData
                );

                setSuccess("Guarantor updated successfully.");
            } else {
                await createLoanGuarantor({
                    LoanApplicationId: Number(selectedApplicationId),
                    ...formData,
                });

                setSuccess("Guarantor added successfully.");
            }

            setModalOpen(false);
            setSelectedGuarantor(null);

            await loadGuarantors(selectedApplicationId);
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (guarantor) => {
        const confirmed = window.confirm(
            `Are you sure you want to remove ${guarantor.fullName}?`
        );

        if (!confirmed) return;

        setError("");
        setSuccess("");

        try {
            await deleteLoanGuarantor(guarantor.id);

            setSuccess("Guarantor removed successfully.");

            await loadGuarantors(selectedApplicationId);
        } catch (err) {
            setError(getErrorMessage(err));
        }
    };

    const handleVerify = async (guarantor) => {
        const remarks = window.prompt(
            "Enter verification remarks (optional):"
        );

        if (remarks === null) return;

        setError("");
        setSuccess("");

        try {
            await verifyLoanGuarantor(guarantor.id, {
                VerificationRemarks: remarks.trim() || null,
            });

            setSuccess("Guarantor verified successfully.");

            await loadGuarantors(selectedApplicationId);
        } catch (err) {
            setError(getErrorMessage(err));
        }
    };

    const handleReject = async (guarantor) => {
        const remarks = window.prompt(
            "Enter rejection remarks (minimum 5 characters):"
        );

        if (remarks === null) return;

        if (remarks.trim().length < 5) {
            setError("Rejection remarks must be at least 5 characters.");
            return;
        }

        if (remarks.trim().length > 500) {
            setError("Rejection remarks cannot exceed 500 characters.");
            return;
        }

        setError("");
        setSuccess("");

        try {
            await rejectLoanGuarantor(guarantor.id, {
                RejectionRemarks: remarks.trim(),
            });

            setSuccess("Guarantor rejected successfully.");

            await loadGuarantors(selectedApplicationId);
        } catch (err) {
            setError(getErrorMessage(err));
        }
    };

    const selectedApplication = applications.find(
        (application) =>
            String(application.id) === String(selectedApplicationId)
    );

    if (loading) {
        return (
            <MainLayout user={currentUser}>
                <div className="p-6 text-center text-zinc-500">
                    Loading loan guarantors...
                </div>
            </MainLayout>
        );
    }

    return (
        <MainLayout user={currentUser}>
            <div className="space-y-6 p-4 sm:p-6">
                {/* Page Header */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="text-2xl font-bold text-zinc-900">
                            Loan Guarantors
                        </h1>
                        <p className="mt-1 text-sm text-zinc-500">
                            Manage and review guarantors linked to loan applications.
                        </p>
                    </div>

                    {canManage && selectedApplicationId && (
                        <button
                            onClick={openAddModal}
                            className="rounded-xl bg-gradient-to-r from-pink-600 via-pink-500 to-rose-500 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-pink-500/25 transition hover:brightness-105 cursor-pointer"
                        >
                            + Add Guarantor
                        </button>
                    )}
                </div>

                {/* Alerts */}
                {error && (
                    <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                        <span>{error}</span>
                        <button
                            onClick={() => setError("")}
                            className="font-bold text-red-600 hover:text-red-800 cursor-pointer"
                        >
                            ✕
                        </button>
                    </div>
                )}

                {success && (
                    <div className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                        <span>{success}</span>
                        <button
                            onClick={() => setSuccess("")}
                            className="font-bold text-emerald-600 hover:text-emerald-800 cursor-pointer"
                        >
                            ✕
                        </button>
                    </div>
                )}

                {/* Application Selection */}
                <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-sm">
                    <label className="mb-2 block text-sm font-semibold text-zinc-800">
                        Select Loan Application
                    </label>

                    <select
                        value={selectedApplicationId}
                        onChange={(e) =>
                            setSelectedApplicationId(e.target.value)
                        }
                        className="w-full max-w-xl rounded-xl border border-pink-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-pink-500 focus:ring-2 focus:ring-pink-200"
                    >
                        <option value="">Select an application</option>

                        {applications.map((application) => (
                            <option
                                key={application.id}
                                value={application.id}
                            >
                                {application.applicationNumber
                                    ? `${application.applicationNumber} - ${application.applicantName || "Applicant"}`
                                    : `Application #${application.id}`}
                            </option>
                        ))}
                    </select>

                    {selectedApplication && (
                        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-pink-100 pt-4 sm:grid-cols-3">
                            <div>
                                <p className="text-xs text-zinc-500">
                                    Applicant
                                </p>
                                <p className="mt-1 text-sm font-semibold text-zinc-900">
                                    {selectedApplication.applicantName || "—"}
                                </p>
                            </div>

                            <div>
                                <p className="text-xs text-zinc-500">
                                    Application Number
                                </p>
                                <p className="mt-1 text-sm font-semibold text-zinc-900">
                                    {selectedApplication.applicationNumber || "—"}
                                </p>
                            </div>

                            <div>
                                <p className="text-xs text-zinc-500">
                                    Application Status
                                </p>
                                <p className="mt-1 text-sm font-semibold text-pink-600">
                                    {selectedApplication.statusName || "—"}
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                {/* Guarantor Table */}
                {selectedApplicationId ? (
                    <>
                        <div className="flex items-center justify-between">
                            <div>
                                <h2 className="text-lg font-semibold text-zinc-900">
                                    Guarantor Records
                                </h2>
                                <p className="mt-1 text-xs text-zinc-500">
                                    {guarantors.length} guarantor(s) found
                                </p>
                            </div>
                        </div>

                        <LoanGuarantorTable
                            guarantors={guarantors}
                            loading={tableLoading}
                            canManage={canManage}
                            canReview={canReview}
                            onEdit={openEditModal}
                            onDelete={handleDelete}
                            onVerify={handleVerify}
                            onReject={handleReject}
                        />
                    </>
                ) : (
                    <div className="rounded-2xl border border-pink-100 bg-white p-10 text-center shadow-sm">
                        <p className="font-semibold text-zinc-900">
                            No loan application available
                        </p>
                        <p className="mt-1 text-sm text-zinc-500">
                            Select an application to view its guarantors.
                        </p>
                    </div>
                )}

                {/* Add / Edit Modal */}
                <LoanGuarantorModal
                    isOpen={modalOpen}
                    onClose={closeModal}
                    onSubmit={handleSave}
                    guarantor={selectedGuarantor}
                    loading={saving}
                />
            </div>
        </MainLayout>
    );
}

export default LoanGuarantors;