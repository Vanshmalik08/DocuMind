using System.ComponentModel.DataAnnotations;

namespace DocuMind.API.DTOs;

public class AskRequest
{
    [Required, MinLength(1), MaxLength(10)]
    public List<int> DocumentIds { get; set; } = new();

    [Required, StringLength(2000, MinimumLength = 1)]
    public string Question { get; set; } = string.Empty;

    /// <summary>Set to continue an existing conversation; leave empty to start a new one.</summary>
    public int? ConversationId { get; set; }
}

/// <summary>Where an answer came from. Snippet is the start of the cited passage so the UI can show it.</summary>
public record SourceDto(int DocumentId, string DocumentName, int? PageNumber, string Snippet);

public record AskResponse(int ConversationId, int MessageId, string Answer, IReadOnlyList<SourceDto> Sources);

public record ConversationDto(
    int Id,
    string Title,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    int MessageCount,
    IReadOnlyList<int> DocumentIds);

public record MessageDto(int Id, string Role, string Content, DateTime CreatedAt, IReadOnlyList<SourceDto> Sources);
