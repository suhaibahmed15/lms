using LMS.Application.DTO.LatePayment;
using LMS.Application.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace LMS.API.Controllers;

[ApiController]
[Route("api/loan-penalties")]
[Authorize]
public class LoanPenaltiesController : ControllerBase
{
    private readonly ILoanPenaltyService _service;

    public LoanPenaltiesController(ILoanPenaltyService service)
    {
        _service = service;
    }

    private bool TryGetUserId(out int userId)
    {
        var userIdValue = User.FindFirst("UserId")?.Value
            ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

        return int.TryParse(userIdValue, out userId) && userId > 0;
    }

    [HttpGet]
    [Authorize(Policy = "Permission:PENALTY_VIEW")]
    public async Task<IActionResult> GetAll(
        [FromQuery] int? loanId = null,
        [FromQuery] int? scheduleId = null,
        [FromQuery] string? penaltyType = null,
        [FromQuery] string? status = null,
        [FromQuery] string? search = null)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized(new { message = "Invalid user token." });

        try
        {
            var data = await _service.GetAllPenaltiesAsync(userId, loanId, scheduleId, penaltyType, status, search);
            return Ok(new { message = "Penalty transactions retrieved successfully.", data });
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

    [HttpGet("overdue-installments")]
    [Authorize(Policy = "Permission:PENALTY_VIEW")]
    public async Task<IActionResult> GetOverdueInstallments(
        [FromQuery] int? loanId = null,
        [FromQuery] string? search = null)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized(new { message = "Invalid user token." });

        try
        {
            var data = await _service.GetOverdueInstallmentsAsync(userId, loanId, search);
            return Ok(new { message = "Overdue installments retrieved successfully.", data });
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

    [HttpGet("loan/{loanId:int}")]
    [Authorize(Policy = "Permission:PENALTY_VIEW")]
    public async Task<IActionResult> GetByLoanId(int loanId)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized(new { message = "Invalid user token." });

        try
        {
            var data = await _service.GetByLoanIdAsync(userId, loanId);
            return Ok(new { message = "Loan penalties retrieved successfully.", data });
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

    [HttpGet("installment/{scheduleId:int}")]
    [Authorize(Policy = "Permission:PENALTY_VIEW")]
    public async Task<IActionResult> GetByInstallmentId(int scheduleId)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized(new { message = "Invalid user token." });

        try
        {
            var data = await _service.GetByInstallmentIdAsync(userId, scheduleId);
            return Ok(new { message = "Installment penalty breakdown retrieved successfully.", data });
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

    [HttpGet("summary")]
    [Authorize(Policy = "Permission:PENALTY_VIEW")]
    public async Task<IActionResult> GetSummary([FromQuery] int? loanId = null)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized(new { message = "Invalid user token." });

        try
        {
            var data = await _service.GetSummaryAsync(userId, loanId);
            return Ok(new { message = "Penalty summary retrieved successfully.", data });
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

    [HttpPost("{id:int}/waive")]
    [Authorize(Policy = "Permission:PENALTY_WAIVE")]
    public async Task<IActionResult> Waive(int id, [FromBody] WaivePenaltyDto dto)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized(new { message = "Invalid user token." });

        try
        {
            var data = await _service.WaivePenaltyAsync(userId, id, dto);
            return Ok(new { message = "Penalty waived successfully.", data });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(403, new { message = ex.Message });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPost("process")]
    [Authorize(Policy = "Permission:PENALTY_PROCESS")]
    public async Task<IActionResult> Process([FromBody] ProcessPenaltiesRequestDto? dto = null)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized(new { message = "Invalid user token." });

        var roleKey = User.FindFirst(ClaimTypes.Role)?.Value?.ToUpperInvariant() ?? string.Empty;
        if (roleKey != "ADMIN")
            return StatusCode(403, new { message = "Only Administrators can manually trigger penalty processing." });

        var result = await _service.ProcessAutomatedPenaltiesAsync(dto?.AsOfDate, userId);
        return Ok(new { message = "Late payment penalty processing completed successfully.", data = result });
    }
}
