using System.Text.Json;
using DocuMind.API.Data;
using DocuMind.API.DTOs;
using DocuMind.API.Helpers;
using DocuMind.API.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace DocuMind.API.Services;

public interface IChatService
{
    Task<AskResponse> AskAsync(string userId, AskRequest request, CancellationToken ct);
    Task<IReadOnlyList<ConversationDto>> ListConversationsAsync(string userId, string? search, CancellationToken ct);
    Task<IReadOnlyList<MessageDto>> GetMessagesAsync(string userId, int conversationId, CancellationToken ct);
    Task DeleteConversationAsync(string userId, int conversationId, CancellationToken ct);
}

/// <summary>
/// Orchestrates the RAG flow: check ownership, retrieve chunks, build a grounded prompt,
/// call the model, extract the cited sources, and save both messages.
/// </summary>
public class ChatService : IChatService
{
    public const string NoMatchMessage =
        "I could not find anything in the selected documents that relates to that question. " +
        "Try rephrasing it or selecting different documents.";

    private const int HistoryMessageLimit = 6;

    private readonly AppDbContext _db;
    private readonly IRetrievalService _retrieval;
    private readonly ILlmClient _llm;
    private readonly LlmOptions _options;

    public ChatService(AppDbContext db, IRetrievalService retrieval, ILlmClient llm, IOptions<LlmOptions> options)
    {
        _db = db;
        _retrieval = retrieval;
        _llm = llm;
        _options = options.Value;
    }

    public async Task<AskResponse> AskAsync(string userId, AskRequest request, CancellationToken ct)
    {
        var question = (request.Question ?? string.Empty).Trim();
        if (question.Length == 0)
        {
            throw new AppException(400, "Type a question first.");
        }

        var documentIds = (request.DocumentIds ?? new List<int>()).Distinct().ToList();
        if (documentIds.Count == 0)
        {
            throw new AppException(400, "Select at least one document.");
        }

        if (documentIds.Count > 10)
        {
            throw new AppException(400, "You can ask about up to 10 documents at a time.");
        }

        var askedAt = DateTime.UtcNow;

        // 1. Ownership: all selected documents must belong to the caller and be ready.
        var documents = await _db.Documents.AsNoTracking()
            .Where(d => d.UserId == userId && documentIds.Contains(d.Id))
            .Select(d => new { d.Id, d.ProcessingStatus })
            .ToListAsync(ct);

        if (documents.Count != documentIds.Count)
        {
            throw new AppException(404, "One or more selected documents were not found.");
        }

        if (documents.Any(d => d.ProcessingStatus != ProcessingStatus.Ready))
        {
            throw new AppException(400, "Every selected document must be processed successfully before you can ask about it.");
        }

        // 2. Conversation: continue an owned one or start a new one.
        Conversation conversation;
        var history = new List<LlmMessage>();

        if (request.ConversationId is int conversationId)
        {
            conversation = await _db.Conversations
                               .FirstOrDefaultAsync(c => c.Id == conversationId && c.UserId == userId, ct)
                           ?? throw new AppException(404, "Conversation not found.");

            var recent = await _db.Messages.AsNoTracking()
                .Where(m => m.ConversationId == conversationId)
                .OrderByDescending(m => m.Id)
                .Take(HistoryMessageLimit)
                .ToListAsync(ct);

            recent.Reverse();
            history = recent
                .Select(m => m.Role == MessageRole.User
                    ? new LlmMessage("user", m.Content)
                    : new LlmMessage("assistant", AnswerParser.StripMarkers(m.Content)))
                .ToList();
        }
        else
        {
            conversation = new Conversation
            {
                UserId = userId,
                Title = Truncate(question, 60),
                CreatedAt = askedAt
            };
            _db.Conversations.Add(conversation);
        }

        // 3. Retrieval over the selected documents only.
        var candidates = await _db.DocumentChunks.AsNoTracking()
            .Where(c => documentIds.Contains(c.DocumentId) && c.Document!.UserId == userId)
            .Select(c => new ChunkCandidate(c.Id, c.DocumentId, c.Document!.FileName, c.PageNumber, c.Content))
            .ToListAsync(ct);

        var ranked = _retrieval.Rank(question, candidates, _options.TopK);

        // 4. Answer.
        string answer;
        List<SourceDto> sources;

        if (ranked.Count == 0)
        {
            // Nothing matched, so there is nothing to ground an answer on. Skip the model call.
            answer = NoMatchMessage;
            sources = new List<SourceDto>();
        }
        else if (!_llm.IsConfigured)
        {
            (answer, sources) = PromptBuilder.BuildExtractive(ranked);
        }
        else
        {
            var llmRequest = PromptBuilder.Build(question, ranked, history);
            var raw = await _llm.CompleteAsync(llmRequest, ct);
            var parsed = AnswerParser.Parse(raw, ranked);
            sources = PromptBuilder.ToSources(parsed.UsedChunks);
            answer = AnswerParser.RenumberMarkers(parsed.Answer, ranked, sources);
        }

        if (string.IsNullOrWhiteSpace(answer))
        {
            answer = "I could not produce an answer from the selected documents. Try rephrasing the question.";
        }

        // 5. Save the exchange. One SaveChanges keeps a failed model call from leaving half a conversation behind.
        var answeredAt = DateTime.UtcNow;
        conversation.UpdatedAt = answeredAt;
        conversation.DocumentIdsJson = JsonSerializer.Serialize(documentIds, AppJson.Options);

        var userMessage = new Message
        {
            Conversation = conversation,
            Role = MessageRole.User,
            Content = question,
            CreatedAt = askedAt
        };
        var assistantMessage = new Message
        {
            Conversation = conversation,
            Role = MessageRole.Assistant,
            Content = answer,
            SourcesJson = sources.Count > 0 ? JsonSerializer.Serialize(sources, AppJson.Options) : null,
            CreatedAt = answeredAt
        };
        _db.Messages.Add(userMessage);
        _db.Messages.Add(assistantMessage);

        await _db.SaveChangesAsync(ct);

        // The database assigns the ids during SaveChanges, so they can only be read afterwards.
        return new AskResponse(conversation.Id, assistantMessage.Id, answer, sources);
    }

    public async Task<IReadOnlyList<ConversationDto>> ListConversationsAsync(
        string userId, string? search, CancellationToken ct)
    {
        var query = _db.Conversations.AsNoTracking().Where(c => c.UserId == userId);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(c => c.Title.Contains(term));
        }

        var rows = await query
            .OrderByDescending(c => c.UpdatedAt)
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

        return rows
            .Select(r => ConversationMapping.ToDto(r.Id, r.Title, r.CreatedAt, r.UpdatedAt, r.MessageCount, r.DocumentIdsJson))
            .ToList();
    }

    public async Task<IReadOnlyList<MessageDto>> GetMessagesAsync(string userId, int conversationId, CancellationToken ct)
    {
        // Ownership first: someone else's conversation looks exactly like one that does not exist.
        var owned = await _db.Conversations.AsNoTracking()
            .AnyAsync(c => c.Id == conversationId && c.UserId == userId, ct);
        if (!owned)
        {
            throw new AppException(404, "Conversation not found.");
        }

        var messages = await _db.Messages.AsNoTracking()
            .Where(m => m.ConversationId == conversationId)
            .OrderBy(m => m.Id)
            .ToListAsync(ct);

        return messages.Select(ToDto).ToList();
    }

    public async Task DeleteConversationAsync(string userId, int conversationId, CancellationToken ct)
    {
        var conversation = await _db.Conversations
                               .FirstOrDefaultAsync(c => c.Id == conversationId && c.UserId == userId, ct)
                           ?? throw new AppException(404, "Conversation not found.");

        _db.Conversations.Remove(conversation); // messages go with it through the cascade delete
        await _db.SaveChangesAsync(ct);
    }

    private static MessageDto ToDto(Message m) =>
        new(m.Id, m.Role.ToString(), m.Content, m.CreatedAt, ReadSources(m.SourcesJson));

    private static List<SourceDto> ReadSources(string? json)
    {
        if (string.IsNullOrEmpty(json))
        {
            return new List<SourceDto>();
        }

        try
        {
            return JsonSerializer.Deserialize<List<SourceDto>>(json, AppJson.Options) ?? new List<SourceDto>();
        }
        catch (JsonException)
        {
            return new List<SourceDto>();
        }
    }

    private static string Truncate(string value, int max) =>
        value.Length <= max ? value : value[..(max - 3)].TrimEnd() + "...";
}
