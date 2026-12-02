namespace DocuMind.API.Models;

public class Document
{
    public int Id { get; set; }

    public string UserId { get; set; } = string.Empty;
    public ApplicationUser? User { get; set; }

    /// <summary>Name shown to the user (the original upload name).</summary>
    public string FileName { get; set; } = string.Empty;

    /// <summary>Server-generated name on disk. The storage folder comes from configuration.</summary>
    public string StoredFileName { get; set; } = string.Empty;

    /// <summary>"pdf", "docx" or "txt".</summary>
    public string FileType { get; set; } = string.Empty;

    public long SizeBytes { get; set; }
    public DateTime UploadedAt { get; set; } = DateTime.UtcNow;

    public ProcessingStatus ProcessingStatus { get; set; } = ProcessingStatus.Processing;
    public string? ProcessingError { get; set; }
    public int? PageCount { get; set; }

    public List<DocumentChunk> Chunks { get; set; } = new();
}
