import api from "./api";

// Late Payment Policies
export const getLatePaymentPolicies = async () => {
    const response = await api.get("/late-payment-policies");
    return response.data;
};

export const getLatePaymentPolicyById = async (id) => {
    const response = await api.get(`/late-payment-policies/${id}`);
    return response.data;
};

export const createLatePaymentPolicy = async (data) => {
    const response = await api.post("/late-payment-policies", data);
    return response.data;
};

export const updateLatePaymentPolicy = async (id, data) => {
    const response = await api.put(`/late-payment-policies/${id}`, data);
    return response.data;
};

// Loan Penalties & Overdue Installments
export const getLoanPenalties = async (params = {}) => {
    const response = await api.get("/loan-penalties", { params });
    return response.data;
};

export const getOverdueInstallments = async (params = {}) => {
    const response = await api.get("/loan-penalties/overdue-installments", { params });
    return response.data;
};

export const getLoanPenaltiesByLoan = async (loanId) => {
    const response = await api.get(`/loan-penalties/loan/${loanId}`);
    return response.data;
};

export const getInstallmentPenaltyBreakdown = async (scheduleId) => {
    const response = await api.get(`/loan-penalties/installment/${scheduleId}`);
    return response.data;
};

export const getPenaltySummary = async (params = {}) => {
    const response = await api.get("/loan-penalties/summary", { params });
    return response.data;
};

export const waiveLoanPenalty = async (id, data) => {
    const response = await api.post(`/loan-penalties/${id}/waive`, data);
    return response.data;
};

export const processPenalties = async (data = {}) => {
    const response = await api.post("/loan-penalties/process", data);
    return response.data;
};

export default {
    getLatePaymentPolicies,
    getLatePaymentPolicyById,
    createLatePaymentPolicy,
    updateLatePaymentPolicy,
    getLoanPenalties,
    getOverdueInstallments,
    getLoanPenaltiesByLoan,
    getInstallmentPenaltyBreakdown,
    getPenaltySummary,
    waiveLoanPenalty,
    processPenalties
};
