using System.Text.Json;

namespace DocuMind.API.Helpers;

/// <summary>Shared serializer settings for JSON we store in the database.</summary>
public static class AppJson
{
    public static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web);
}
