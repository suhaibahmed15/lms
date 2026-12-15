
import api from "./api";

// Get all conversations belonging to the logged-in user
export const getAIConversations = async () => {
    const response = await api.get("/AIChat/conversations");
    return response.data?.data || [];
};

// Get one conversation with its messages and sources
export const getAIConversation = async (conversationId) => {
    const response = await api.get(
        `/AIChat/conversations/${conversationId}`
    );

    return response.data?.data || null;
};

// Send a message to the AI assistant
export const sendAIMessage = async (question, conversationId = null) => {
    const response = await api.post("/AIChat/message", {
        conversationId,
        question
    });

    return response.data?.data || null;
};

// Delete a conversation
export const deleteAIConversation = async (conversationId) => {
    const response = await api.delete(
        `/AIChat/conversations/${conversationId}`
    );

    return response.data;
};
