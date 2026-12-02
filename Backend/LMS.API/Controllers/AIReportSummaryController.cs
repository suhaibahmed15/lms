using System.Security.Claims;
using LMS.Application.DTO.AI;
using LMS.Application.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LMS.API.Controllers;

[Route("api/ai-reports")]
[ApiController]
[Authorize]
public class AIReportSummaryController : ControllerBase
{
    private readonly IAIReportSummaryService _reportSummaryService;

    public AIReportSummaryController(IAIReportSummaryService reportSummaryService)
    {
        _reportSummaryService = reportSummaryService;
    }

    private bool TryGetUserId(out int userId)
    {
        var value = User.FindFirstValue("UserId")
            ?? User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(value, out userId) && userId > 0;
    }

    [HttpPost("summarize")]
    [Authorize(Policy = "Permission:AI_REPORT_SUMMARY_VIEW")]
    public async Task<IActionResult> SummarizeReport([FromBody] AIReportSummaryRequestDto request)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized(new { message = "Invalid user token." });

        try
        {
            var result = await _reportSummaryService.SummarizeReportAsync(userId, request ?? new AIReportSummaryRequestDto());
            return Ok(new { message = "AI report summary generated successfully.", data = result });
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
