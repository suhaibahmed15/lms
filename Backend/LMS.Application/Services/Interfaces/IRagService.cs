using LMS.Application.DTO.Chatbot;

namespace LMS.Application.Services.Interfaces;

public interface IRagService
{
    /// <summary>
    /// Performs semantic and BM25 token matching against bank policy knowledge documents.
    /// </summary>
    Task<List<KnowledgeChunkDto>> RetrieveRelevantChunksAsync(string query, int topK = 3);

    /// <summary>
    /// Builds an augmented system prompt combining retrieved bank knowledge chunks and live database products.
    /// </summary>
    string BuildAugmentedSystemPrompt(string userQuery, IEnumerable<dynamic> liveProducts, List<KnowledgeChunkDto> retrievedChunks);

    /// <summary>
    /// Returns all active knowledge documents in the bank corpus for review or audit.
    /// </summary>
    Task<List<KnowledgeChunkDto>> GetAllDocumentsAsync();

    /// <summary>
    /// Ensures standard bank policy manuals, repayment regulations, and loan underwriting guidelines are seeded.
    /// </summary>
    Task SeedDefaultKnowledgeBaseAsync();
}
