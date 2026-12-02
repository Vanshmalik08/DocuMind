namespace DocuMind.API.Models;

public class Message
{
    public int Id { get; set; }

    public int ConversationId { get; set; }
    public Conversation? Conversation { get; set; }

    public MessageRole Role { get; set; }
    public string Content { get; set; } = string.Empty;

    /// <summary>JSON array of cited sources, stored on assistant messages so history keeps its citations.</summary>
    public string? SourcesJson { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
