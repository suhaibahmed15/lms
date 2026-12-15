
using LMS.Application.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LMS.API.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class QdrantTestController : ControllerBase
{
    private readonly IQdrantService _qdrantService;

    public QdrantTestController(IQdrantService qdrantService)
    {
        _qdrantService = qdrantService;
    }

    [HttpGet("connection")]
    public async Task<IActionResult> TestConnection(
        CancellationToken cancellationToken)
    {
        var connected = await _qdrantService.TestConnectionAsync(
            cancellationToken);

        if (!connected)
        {
            return StatusCode(503, new
            {
                success = false,
                message = "Qdrant connection failed."
            });
        }

        return Ok(new
        {
            success = true,
            message = "LMS backend connected to Qdrant Cloud successfully."
        });
    }
}
