using System.Security.Claims;
using LMS.Application.DTO.AI;
using LMS.Application.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LMS.API.Controllers;

[Route("api/ai-token-usage")]
[ApiController]
[Authorize(Policy = "Permission:AI_TOKEN_USAGE_VIEW")]
public class AITokenUsageController : ControllerBase
{
    private readonly IAITokenUsageService _tokenUsageService;

    public AITokenUsageController(IAITokenUsageService tokenUsageService)
    {
        _tokenUsageService = tokenUsageService;
    }

    private bool TryGetUserId(out int userId)
    {
        var value = User.FindFirstValue("UserId")
            ?? User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(value, out userId) && userId > 0;
    }

    [HttpGet]
    public async Task<IActionResult> GetDashboard(
        [FromQuery] int? userId = null,
        [FromQuery] string? featureKey = null,
        [FromQuery] DateTime? fromDate = null,
        [FromQuery] DateTime? toDate = null,
        [FromQuery] int limit = 100)
    {
        if (!TryGetUserId(out var currentUserId))
            return Unauthorized(new { message = "Invalid user token." });

        try
        {
            var dashboard = await _tokenUsageService.GetDashboardAsync(currentUserId, new AITokenUsageFilterDto
            {
                UserId = userId,
                FeatureKey = featureKey,
                FromDate = fromDate,
                ToDate = toDate,
                Limit = limit
            });

            return Ok(new { message = "AI token usage report retrieved successfully.", data = dashboard });
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(403, new { message = ex.Message });
        }
    }
}
