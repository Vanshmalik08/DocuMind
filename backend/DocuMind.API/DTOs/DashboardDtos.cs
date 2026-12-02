namespace DocuMind.API.DTOs;

public record DocumentsByTypeDto(int Pdf, int Docx, int Txt);

public record DashboardStatsDto(
    int DocumentCount,
    int ReadyDocumentCount,
    int TotalChunks,
    long TotalStorageBytes,
    int ConversationCount,
    int QuestionCount,
    DocumentsByTypeDto DocumentsByType,
    IReadOnlyList<DocumentDto> RecentDocuments,
    IReadOnlyList<ConversationDto> RecentConversations);
