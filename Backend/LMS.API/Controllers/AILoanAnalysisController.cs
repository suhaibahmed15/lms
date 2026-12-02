using System.Security.Claims;
using LMS.Application.DTO.AI;
using LMS.Application.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LMS.API.Controllers;

[Route("api/ai-analysis")]
[ApiController]
[Authorize]
public class AILoanAnalysisController : ControllerBase
{
    private readonly IAILoanAnalysisService _analysisService;

    public AILoanAnalysisController(IAILoanAnalysisService analysisService)
    {
        _analysisService = analysisService;
    }

    private bool TryGetUserId(out int userId)
    {
        var value = User.FindFirstValue("UserId")
            ?? User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(value, out userId) && userId > 0;
    }

    [HttpPost("loan-application")]
    [Authorize(Policy = "Permission:AI_ANALYSIS_VIEW")]
    public async Task<IActionResult> AnalyzeLoanApplication([FromBody] AIAnalysisRequestDto dto)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized(new { message = "Invalid user token." });

        if (dto == null || dto.LoanApplicationId <= 0)
            return BadRequest(new { message = "Valid LoanApplicationId is required." });

        try
        {
            var result = await _analysisService.AnalyzeLoanApplicationAsync(userId, dto.LoanApplicationId);
            return Ok(new { message = "AI loan application analysis generated successfully.", data = result });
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

    [HttpGet("loan-application/{loanApplicationId:int}/history")]
    [Authorize(Policy = "Permission:AI_ANALYSIS_VIEW")]
    public async Task<IActionResult> GetHistoryByApplication(int loanApplicationId)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized(new { message = "Invalid user token." });

        try
        {
            var history = await _analysisService.GetHistoryByApplicationAsync(userId, loanApplicationId);
            return Ok(new { message = "AI analysis history retrieved successfully.", data = history });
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

    [HttpGet("history")]
    [Authorize(Policy = "Permission:AI_ANALYSIS_VIEW")]
    public async Task<IActionResult> GetRecentAnalyses()
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized(new { message = "Invalid user token." });

        try
        {
            var items = await _analysisService.GetAccessibleAnalysesAsync(userId);
            return Ok(new { message = "Recent AI analyses retrieved successfully.", data = items });
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(403, new { message = ex.Message });
        }
    }
}
