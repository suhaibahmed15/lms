
using System.Security.Claims;
using LMS.Application.DTO.AIDocuments;
using LMS.Application.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LMS.API.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class AIChatController : ControllerBase
{
    private readonly IAIChatService _aiChatService;
    private readonly IAIConversationService _conversationService;

    public AIChatController(
        IAIChatService aiChatService,
        IAIConversationService conversationService)
    {
        _aiChatService = aiChatService;
        _conversationService = conversationService;
    }

    private int GetAuthenticatedUserId()
    {
        var userIdValue = User.FindFirst("UserId")?.Value
            ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

        if (!int.TryParse(userIdValue, out var userId) || userId <= 0)
            throw new UnauthorizedAccessException("Invalid authenticated user.");

        return userId;
    }

    [HttpPost("message")]
    public async Task<IActionResult> SendMessage(
        [FromBody] AIChatRequestDto request,
        CancellationToken cancellationToken)
    {
        try
        {
            var result = await _aiChatService.SendMessageAsync(
                GetAuthenticatedUserId(),
                request,
                cancellationToken);

            return Ok(new
            {
                success = true,
                message = "AI response generated successfully.",
                data = result
            });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (UnauthorizedAccessException)
        {
            return Unauthorized(new
            {
                message = "Invalid authenticated user or conversation access denied."
            });
        }
    }

    [HttpGet("conversations")]
    public async Task<IActionResult> GetConversations()
    {
        try
        {
            var result = await _conversationService.GetUserConversationsAsync(
                GetAuthenticatedUserId());

            return Ok(new
            {
                success = true,
                data = result
            });
        }
        catch (UnauthorizedAccessException)
        {
            return Unauthorized();
        }
    }

    [HttpGet("conversations/{id:int}")]
    public async Task<IActionResult> GetConversation(int id)
    {
        try
        {
            var result = await _conversationService.GetConversationAsync(
                id,
                GetAuthenticatedUserId());

            if (result == null)
                return NotFound(new
                {
                    message = "Conversation not found."
                });

            return Ok(new
            {
                success = true,
                data = result
            });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (UnauthorizedAccessException)
        {
            return Unauthorized();
        }
    }

    [HttpDelete("conversations/{id:int}")]
    public async Task<IActionResult> DeleteConversation(int id)
    {
        try
        {
            var deleted = await _conversationService.DeleteConversationAsync(
                id,
                GetAuthenticatedUserId());

            if (!deleted)
                return NotFound(new
                {
                    message = "Conversation not found."
                });

            return Ok(new
            {
                success = true,
                message = "Conversation deleted successfully."
            });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (UnauthorizedAccessException)
        {
            return Unauthorized();
        }
    }
}
