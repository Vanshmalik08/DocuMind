using DocuMind.API.DTOs;
using DocuMind.API.Helpers;
using DocuMind.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace DocuMind.API.Controllers;

[ApiController]
[Authorize]
[Route("api/chat")]
public class ChatController : ControllerBase
{
    private readonly IChatService _chat;

    public ChatController(IChatService chat)
    {
        _chat = chat;
    }

    // Every question can cost money at the AI provider, so this endpoint has its own rate limit.
    [HttpPost("ask")]
    [EnableRateLimiting("chat")]
    public async Task<ActionResult<AskResponse>> Ask(AskRequest request, CancellationToken ct)
    {
        return Ok(await _chat.AskAsync(User.GetUserId(), request, ct));
    }

    [HttpGet("conversations")]
    public async Task<ActionResult<IReadOnlyList<ConversationDto>>> Conversations(
        [FromQuery] string? search, CancellationToken ct)
    {
        return Ok(await _chat.ListConversationsAsync(User.GetUserId(), search, ct));
    }

    [HttpGet("{id:int}/messages")]
    public async Task<ActionResult<IReadOnlyList<MessageDto>>> Messages(int id, CancellationToken ct)
    {
        return Ok(await _chat.GetMessagesAsync(User.GetUserId(), id, ct));
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await _chat.DeleteConversationAsync(User.GetUserId(), id, ct);
        return NoContent();
    }
}
