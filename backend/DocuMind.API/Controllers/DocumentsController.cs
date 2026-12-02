using DocuMind.API.DTOs;
using DocuMind.API.Helpers;
using DocuMind.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace DocuMind.API.Controllers;

[ApiController]
[Authorize]
[Route("api/documents")]
public class DocumentsController : ControllerBase
{
    // A little above the per-file limit to leave room for the multipart envelope.
    private const long MaxRequestBytes = 12 * 1024 * 1024;

    private readonly IDocumentService _documents;

    public DocumentsController(IDocumentService documents)
    {
        _documents = documents;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<DocumentDto>>> List([FromQuery] string? search, CancellationToken ct)
    {
        return Ok(await _documents.ListAsync(User.GetUserId(), search, ct));
    }

    [HttpPost("upload")]
    [EnableRateLimiting("upload")]
    [RequestSizeLimit(MaxRequestBytes)]
    public async Task<ActionResult<DocumentDto>> Upload(IFormFile file, CancellationToken ct)
    {
        var document = await _documents.UploadAsync(User.GetUserId(), file, ct);
        return CreatedAtAction(nameof(Get), new { id = document.Id }, document);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<DocumentDto>> Get(int id, CancellationToken ct)
    {
        return Ok(await _documents.GetAsync(User.GetUserId(), id, ct));
    }

    /// <summary>The extracted text chunks, used by the preview page for DOCX and TXT files.</summary>
    [HttpGet("{id:int}/text")]
    public async Task<ActionResult<DocumentTextDto>> Text(int id, CancellationToken ct)
    {
        return Ok(await _documents.GetTextAsync(User.GetUserId(), id, ct));
    }

    /// <summary>
    /// The original file, streamed back to its owner. The service checks ownership first, and the
    /// file lives outside any publicly served folder, so this endpoint is the only way to read it.
    /// </summary>
    [HttpGet("{id:int}/file")]
    public async Task<IActionResult> Download(int id, CancellationToken ct)
    {
        var file = await _documents.GetFileAsync(User.GetUserId(), id, ct);

        // Stop the browser from guessing a different content type for user-supplied files.
        Response.Headers["X-Content-Type-Options"] = "nosniff";
        return PhysicalFile(file.PhysicalPath, file.ContentType, file.DownloadName);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await _documents.DeleteAsync(User.GetUserId(), id, ct);
        return NoContent();
    }
}
