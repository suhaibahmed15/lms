
using System.Security.Claims;
using LMS.Application.DTO.AIDocuments;
using LMS.Application.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LMS.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class AIDocumentsController : ControllerBase
{
    private readonly IAIDocumentService _service;
    private readonly IAIDocumentRetrievalService _retrievalService;

    public AIDocumentsController(
        IAIDocumentService service,
        IAIDocumentRetrievalService retrievalService)
    {
        _service = service;
        _retrievalService = retrievalService;
    }

    // POST: api/AIDocuments/upload
    [HttpPost("upload")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(11 * 1024 * 1024)]
    public async Task<IActionResult> Upload(
        [FromForm] CreateAIDocumentDto dto)
    {
        var userId = GetUserId();

        if (userId == null)
            return Unauthorized(new { message = "Invalid user token." });

        try
        {
            var result = await _service.UploadAsync(userId.Value, dto);

            return Ok(new
            {
                message = "AI knowledge document uploaded successfully.",
                document = result
            });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(403, new { message = ex.Message });
        }
    }

    // GET: api/AIDocuments
    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var userId = GetUserId();

        if (userId == null)
            return Unauthorized(new { message = "Invalid user token." });

        try
        {
            var documents = await _service.GetAllAsync(userId.Value);

            return Ok(documents);
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(403, new { message = ex.Message });
        }
    }

    // POST: api/AIDocuments/search
    [HttpPost("search")]
    public async Task<IActionResult> Search(
        [FromBody] AIDocumentRetrievalRequestDto request)
    {
        var userId = GetUserId();

        if (userId == null)
            return Unauthorized(new { message = "Invalid user token." });

        if (request == null ||
            string.IsNullOrWhiteSpace(request.Question))
        {
            return BadRequest(new { message = "Question is required." });
        }

        try
        {
            var results =
              await _retrievalService.RetrieveRelevantChunksAsync(userId.Value,  request);

            return Ok(new
            {
                message = "Document search completed successfully.",
                results
            });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    // Extract authenticated user ID from JWT.
    private int? GetUserId()
    {
        var userIdValue = User.FindFirstValue("UserId")
            ?? User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (string.IsNullOrWhiteSpace(userIdValue) ||
            !int.TryParse(userIdValue, out var userId))
        {
            return null;
        }

        return userId;
    }
}
