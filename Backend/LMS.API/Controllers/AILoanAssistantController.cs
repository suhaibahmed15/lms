using System.Security.Claims;
using LMS.Application.DTO.AI;
using LMS.Application.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LMS.API.Controllers;

[Route("api/ai-assistant")]
[ApiController]
[Authorize]
public class AILoanAssistantController : ControllerBase
{
    private readonly IAILoanAssistantService _assistantService;

    public AILoanAssistantController(IAILoanAssistantService assistantService)
    {
        _assistantService = assistantService;
    }

    private bool TryGetUserId(out int userId)
    {
        var value = User.FindFirstValue("UserId")
            ?? User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(value, out userId) && userId > 0;
    }

    [HttpGet("conversations")]
    [Authorize(Policy = "Permission:AI_LOAN_ASSISTANT_VIEW")]
    public async Task<IActionResult> GetConversations()
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized(new { message = "Invalid user token." });

        try
        {
            var conversations = await _assistantService.GetUserConversationsAsync(userId);
            return Ok(new { message = "Conversations retrieved successfully.", data = conversations });
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(403, new { message = ex.Message });
        }
    }

    [HttpPost("conversations")]
    [Authorize(Policy = "Permission:AI_LOAN_ASSISTANT_VIEW")]
    public async Task<IActionResult> CreateConversation([FromBody] CreateConversationDto? dto)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized(new { message = "Invalid user token." });

        try
        {
            var created = await _assistantService.CreateConversationAsync(userId, dto);
            return Ok(new { message = "Conversation created successfully.", data = created });
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(403, new { message = ex.Message });
        }
    }

    [HttpGet("conversations/{conversationId:int}/messages")]
    [Authorize(Policy = "Permission:AI_LOAN_ASSISTANT_VIEW")]
    public async Task<IActionResult> GetConversationMessages(int conversationId)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized(new { message = "Invalid user token." });

        try
        {
            var messages = await _assistantService.GetConversationMessagesAsync(userId, conversationId);
            return Ok(new { message = "Conversation messages retrieved successfully.", data = messages });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(403, new { message = ex.Message });
        }
    }

    [HttpPut("conversations/{conversationId:int}/rename")]
    [Authorize(Policy = "Permission:AI_LOAN_ASSISTANT_VIEW")]
    public async Task<IActionResult> RenameConversation(int conversationId, [FromBody] RenameConversationDto dto)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized(new { message = "Invalid user token." });

        try
        {
            var updated = await _assistantService.RenameConversationAsync(userId, conversationId, dto);
            return Ok(new { message = "Conversation renamed successfully.", data = updated });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(403, new { message = ex.Message });
        }
    }

    [HttpDelete("conversations/{conversationId:int}")]
    [Authorize(Policy = "Permission:AI_LOAN_ASSISTANT_VIEW")]
    public async Task<IActionResult> DeleteConversation(int conversationId)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized(new { message = "Invalid user token." });

        try
        {
            var deleted = await _assistantService.DeleteConversationAsync(userId, conversationId);
            if (!deleted)
                return NotFound(new { message = "Conversation not found or access denied." });

            return Ok(new { message = "Conversation deleted successfully." });
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(403, new { message = ex.Message });
        }
    }

    [HttpPost("ask")]
    [Authorize(Policy = "Permission:AI_LOAN_ASSISTANT_VIEW")]
    public async Task<IActionResult> Ask([FromBody] SendAssistantMessageDto dto)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized(new { message = "Invalid user token." });

        if (dto == null || string.IsNullOrWhiteSpace(dto.Question))
            return BadRequest(new { message = "Question cannot be empty." });

        try
        {
            var result = await _assistantService.AskAssistantAsync(userId, dto);
            return Ok(new { message = "AI Loan Assistant response generated successfully.", data = result });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(403, new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (HttpRequestException ex)
        {
            return StatusCode(502, new { message = "Groq AI provider request failed.", detail = ex.Message });
        }
    }
}
