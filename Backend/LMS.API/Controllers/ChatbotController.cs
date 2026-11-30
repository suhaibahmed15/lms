using System.Security.Claims;
using LMS.Application.DTO.Chatbot;
using LMS.Application.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LMS.API.Controllers;

[Route("api/chatbot")]
[ApiController]
public class ChatbotController : ControllerBase
{
    private readonly IChatbotService _chatbotService;
    private readonly IRagService _ragService;

    public ChatbotController(
        IChatbotService chatbotService,
        IRagService ragService)
    {
        _chatbotService = chatbotService;
        _ragService = ragService;
    }

    // POST: api/chatbot/message
    // Accepts messages from visitors (anonymous) or authenticated users
    [HttpPost("message")]
    [AllowAnonymous]
    public async Task<IActionResult> SendMessage([FromBody] SendChatMessageDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Message))
        {
            return BadRequest(new { message = "Message text cannot be empty." });
        }

        int? userId = null;
        var userIdValue = User.FindFirstValue("UserId")
            ?? User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (int.TryParse(userIdValue, out var parsedId))
        {
            userId = parsedId;
        }

        try
        {
            var response = await _chatbotService.SendMessageAsync(userId, dto);
            return Ok(response);
        }
        catch (Exception ex)
        {
            return StatusCode(500, new
            {
                message = "Failed to process chat message.",
                detail = ex.Message
            });
        }
    }

    // GET: api/chatbot/history/{sessionId}
    [HttpGet("history/{sessionId}")]
    [AllowAnonymous]
    public async Task<IActionResult> GetHistory(string sessionId)
    {
        if (string.IsNullOrWhiteSpace(sessionId))
        {
            return BadRequest(new { message = "Session ID is required." });
        }

        var history = await _chatbotService.GetHistoryAsync(sessionId);
        return Ok(history);
    }

    // DELETE: api/chatbot/history/{sessionId}
    [HttpDelete("history/{sessionId}")]
    [AllowAnonymous]
    public async Task<IActionResult> ClearHistory(string sessionId)
    {
        if (string.IsNullOrWhiteSpace(sessionId))
        {
            return BadRequest(new { message = "Session ID is required." });
        }

        await _chatbotService.ClearHistoryAsync(sessionId);
        return Ok(new { message = "Chat session cleared successfully." });
    }

    // GET: api/chatbot/rag/retrieve?query=penalty
    // Allows testing and verifying RAG knowledge retrieval and relevance scoring
    [HttpGet("rag/retrieve")]
    [AllowAnonymous]
    public async Task<IActionResult> RetrieveChunks([FromQuery] string query, [FromQuery] int topK = 3)
    {
        if (string.IsNullOrWhiteSpace(query))
        {
            return BadRequest(new { message = "Query string is required for RAG retrieval." });
        }

        var chunks = await _ragService.RetrieveRelevantChunksAsync(query, topK);
        return Ok(new
        {
            query,
            retrievedCount = chunks.Count,
            chunks
        });
    }

    // GET: api/chatbot/rag/documents
    // Lists all official bank knowledge documents indexed in the RAG corpus
    [HttpGet("rag/documents")]
    [AllowAnonymous]
    public async Task<IActionResult> GetAllKnowledgeDocuments()
    {
        var documents = await _ragService.GetAllDocumentsAsync();
        return Ok(new
        {
            totalDocuments = documents.Count,
            documents
        });
    }

    // POST: api/chatbot/rag/seed
    [HttpPost("rag/seed")]
    [Authorize(Policy = "Permission:DASHBOARD_VIEW")]
    public async Task<IActionResult> SeedKnowledgeBase()
    {
        await _ragService.SeedDefaultKnowledgeBaseAsync();
        return Ok(new { message = "RAG banking knowledge base seeded successfully." });
    }
}
