import api from "./api";

// Send a message to the AI Chatbot
export const sendChatMessage = async ({ sessionId, message }) => {
    const response = await api.post("/chatbot/message", {
        sessionId,
        message
    });
    return response.data;
};

// Retrieve chat history for a session
export const getChatHistory = async (sessionId) => {
    const response = await api.get(`/chatbot/history/${sessionId}`);
    return response.data;
};

// Clear chat history for a session
export const clearChatHistory = async (sessionId) => {
    const response = await api.delete(`/chatbot/history/${sessionId}`);
    return response.data;
};

export default {
    sendChatMessage,
    getChatHistory,
    clearChatHistory
};
