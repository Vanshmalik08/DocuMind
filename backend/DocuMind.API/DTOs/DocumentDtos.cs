namespace DocuMind.API.DTOs;

public record DocumentDto(
    int Id,
    string FileName,
    string FileType,
    long SizeBytes,
    DateTime UploadedAt,
    string ProcessingStatus,
    string? ProcessingError,
    int? PageCount,
    int ChunkCount);

/// <summary>One stored passage of a document, used by the preview page.</summary>
public record ChunkDto(int ChunkIndex, int? PageNumber, string Content);

public record DocumentTextDto(int DocumentId, IReadOnlyList<ChunkDto> Chunks);

/// <summary>A stored upload on disk, ready to be streamed back to its owner.</summary>
public record StoredDocumentFile(string PhysicalPath, string ContentType, string DownloadName);
