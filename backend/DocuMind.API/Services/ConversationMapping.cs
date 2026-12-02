using System.Text.Json;
using DocuMind.API.DTOs;
using DocuMind.API.Helpers;

namespace DocuMind.API.Services;

/// <summary>
/// Shared by the chat service and the dashboard so both build ConversationDto the same way.
/// The document ids live in a JSON column, so they are read in memory after the query runs.
/// </summary>
public static class ConversationMapping
{
    public static ConversationDto ToDto(
        int id, string title, DateTime createdAt, DateTime updatedAt, int messageCount, string? documentIdsJson) =>
        new(id, title, createdAt, updatedAt, messageCount, ReadDocumentIds(documentIdsJson));

    public static List<int> ReadDocumentIds(string? json)
    {
        if (string.IsNullOrEmpty(json))
        {
            return new List<int>();
        }

        try
        {
            return JsonSerializer.Deserialize<List<int>>(json, AppJson.Options) ?? new List<int>();
        }
        catch (JsonException)
        {
            return new List<int>();
        }
    }
}
