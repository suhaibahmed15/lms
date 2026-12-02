using LMS.Application.DTO.LatePayment;
using LMS.Application.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace LMS.API.Controllers;

[ApiController]
[Route("api/late-payment-policies")]
[Authorize]
public class LatePaymentPoliciesController : ControllerBase
{
    private readonly ILatePaymentPolicyService _service;

    public LatePaymentPoliciesController(ILatePaymentPolicyService service)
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
    [Authorize(Policy = "Permission:LATE_POLICY_VIEW")]
    public async Task<IActionResult> GetAll()
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized(new { message = "Invalid user token." });

        try
        {
            var data = await _service.GetAllAsync(userId);
            return Ok(new { message = "Late payment policies retrieved successfully.", data });
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(403, new { message = ex.Message });
        }
    }

    [HttpGet("{id:int}")]
    [Authorize(Policy = "Permission:LATE_POLICY_VIEW")]
    public async Task<IActionResult> GetById(int id)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized(new { message = "Invalid user token." });

        try
        {
            var data = await _service.GetByIdAsync(userId, id);
            return Ok(new { message = "Late payment policy retrieved successfully.", data });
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

    [HttpPost]
    [Authorize(Policy = "Permission:LATE_POLICY_MANAGE")]
    public async Task<IActionResult> Create([FromBody] CreateLatePaymentPolicyDto dto)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized(new { message = "Invalid user token." });

        try
        {
            var created = await _service.CreateAsync(userId, dto);
            return Ok(new { message = "Late payment policy created successfully.", data = created });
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

    [HttpPut("{id:int}")]
    [Authorize(Policy = "Permission:LATE_POLICY_MANAGE")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateLatePaymentPolicyDto dto)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized(new { message = "Invalid user token." });

        try
        {
            var updated = await _service.UpdateAsync(userId, id, dto);
            return Ok(new { message = "Late payment policy updated successfully.", data = updated });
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
}
