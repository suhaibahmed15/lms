import api from "./api";

// Feature 1: AI Loan Application Analysis
export const analyzeLoanApplication = async (loanApplicationId) => {
    const response = await api.post("/ai-analysis/loan-application", { loanApplicationId });
    return response.data;
};

export const getApplicationAnalysisHistory = async (loanApplicationId) => {
    const response = await api.get(`/ai-analysis/loan-application/${loanApplicationId}/history`);
    return response.data;
};

export const getRecentAnalyses = async () => {
    const response = await api.get("/ai-analysis/history");
    return response.data;
};

// Feature 2: AI Report Summarization
export const summarizeReport = async (payload) => {
    const response = await api.post("/ai-reports/summarize", payload);
    return response.data;
};

// Feature 3: AI Loan Assistant & Persistent Conversation History
export const getConversations = async () => {
    const response = await api.get("/ai-assistant/conversations");
    return response.data;
};

export const createConversation = async (title = null) => {
    const response = await api.post("/ai-assistant/conversations", { title });
    return response.data;
};

export const getConversationMessages = async (conversationId) => {
    const response = await api.get(`/ai-assistant/conversations/${conversationId}/messages`);
    return response.data;
};

export const renameConversation = async (conversationId, title) => {
    const response = await api.put(`/ai-assistant/conversations/${conversationId}/rename`, { title });
    return response.data;
};

export const deleteConversation = async (conversationId) => {
    const response = await api.delete(`/ai-assistant/conversations/${conversationId}`);
    return response.data;
};

export const askLoanAssistant = async ({ conversationId = null, question }) => {
    const response = await api.post("/ai-assistant/ask", { conversationId, question });
    return response.data;
};

// Feature 4 (Admin Only): AI Token Usage Audit
export const getTokenUsageDashboard = async (params = {}) => {
    const response = await api.get("/ai-token-usage", { params });
    return response.data;
};

// AI Prompt Management
export const getAllAIPrompts = async () => {
    const response = await api.get("/ai-prompts");
    return response.data;
};

export default {
    analyzeLoanApplication,
    getApplicationAnalysisHistory,
    getRecentAnalyses,
    summarizeReport,
    getConversations,
    createConversation,
    getConversationMessages,
    renameConversation,
    deleteConversation,
    askLoanAssistant,
    getTokenUsageDashboard,
    getAllAIPrompts
};
