namespace DocuMind.API.Models;

public class DocumentChunk
{
    public int Id { get; set; }

    public int DocumentId { get; set; }
    public Document? Document { get; set; }

    public string Content { get; set; } = string.Empty;

    /// <summary>Null for formats without reliable pages (DOCX, TXT).</summary>
    public int? PageNumber { get; set; }

    /// <summary>Position of the chunk within the document, starting at 0.</summary>
    public int ChunkIndex { get; set; }
}
