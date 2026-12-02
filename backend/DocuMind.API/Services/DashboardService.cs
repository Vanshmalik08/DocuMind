using DocuMind.API.Data;
using DocuMind.API.DTOs;
using DocuMind.API.Models;
using Microsoft.EntityFrameworkCore;

namespace DocuMind.API.Services;

public interface IDashboardService
{
    Task<DashboardStatsDto> GetStatsAsync(string userId, CancellationToken ct);
}

public class DashboardService : IDashboardService
{
    private readonly AppDbContext _db;

    public DashboardService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<DashboardStatsDto> GetStatsAsync(string userId, CancellationToken ct)
    {
        // Every number below starts from the caller's own rows, so one user never sees another's totals.
        var documents = _db.Documents.AsNoTracking().Where(d => d.UserId == userId);

        var documentCount = await documents.CountAsync(ct);
        var readyCount = await documents.CountAsync(d => d.ProcessingStatus == ProcessingStatus.Ready, ct);
        var storageBytes = await documents.SumAsync(d => (long?)d.SizeBytes, ct) ?? 0L;

        var typeRows = await documents
            .GroupBy(d => d.FileType)
            .Select(g => new { FileType = g.Key, Count = g.Count() })
            .ToListAsync(ct);

        int CountOf(string fileType) => typeRows.Where(r => r.FileType == fileType).Sum(r => r.Count);

        var totalChunks = await _db.DocumentChunks.CountAsync(c => c.Document!.UserId == userId, ct);
        var conversationCount = await _db.Conversations.CountAsync(c => c.UserId == userId, ct);
        var questionCount = await _db.Messages.CountAsync(
            m => m.Role == MessageRole.User && m.Conversation!.UserId == userId, ct);

        var recentDocumentRows = await documents
            .OrderByDescending(d => d.UploadedAt)
            .Take(5)
            .Select(d => new { Document = d, ChunkCount = d.Chunks.Count })
            .ToListAsync(ct);

        var recentConversationRows = await _db.Conversations.AsNoTracking()
            .Where(c => c.UserId == userId)
            .OrderByDescending(c => c.UpdatedAt)
            .Take(5)
            .Select(c => new
            {
                c.Id,
                c.Title,
                c.CreatedAt,
                c.UpdatedAt,
                c.DocumentIdsJson,
                MessageCount = c.Messages.Count
            })
            .ToListAsync(ct);

        return new DashboardStatsDto(
            documentCount,
            readyCount,
            totalChunks,
            storageBytes,
            conversationCount,
            questionCount,
            new DocumentsByTypeDto(CountOf("pdf"), CountOf("docx"), CountOf("txt")),
            recentDocumentRows.Select(r => DocumentMapping.ToDto(r.Document, r.ChunkCount)).ToList(),
            recentConversationRows
                .Select(r => ConversationMapping.ToDto(
                    r.Id, r.Title, r.CreatedAt, r.UpdatedAt, r.MessageCount, r.DocumentIdsJson))
                .ToList());
    }
}
