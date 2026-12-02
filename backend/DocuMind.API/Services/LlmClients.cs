using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using DocuMind.API.Helpers;
using Microsoft.Extensions.Options;

namespace DocuMind.API.Services;

public record LlmMessage(string Role, string Content);

public record LlmRequest(string SystemPrompt, IReadOnlyList<LlmMessage> Messages);

/// <summary>
/// The seam where you plug in a model provider. ChatService only knows this interface, so
/// swapping Anthropic for OpenAI (or a fake in a test) never touches the chat logic.
/// </summary>
public interface ILlmClient
{
    /// <summary>False when no API key is configured; the chat service then falls back to excerpts.</summary>
    bool IsConfigured { get; }

    Task<string> CompleteAsync(LlmRequest request, CancellationToken ct);
}

/// <summary>Used when Llm:ApiKey is empty so the app still runs end to end.</summary>
public class NotConfiguredLlmClient : ILlmClient
{
    public bool IsConfigured => false;

    public Task<string> CompleteAsync(LlmRequest request, CancellationToken ct)
    {
        throw new InvalidOperationException("No LLM API key is configured.");
    }
}

/// <summary>
/// Shared plumbing for providers that speak JSON over HTTP: send the request, turn failures into
/// safe errors, and parse the reply. A provider only says how to build its request and where
/// the answer text sits in its response.
/// </summary>
public abstract class HttpLlmClient : ILlmClient
{
    private readonly HttpClient _http;
    private readonly ILogger _logger;

    protected HttpLlmClient(HttpClient http, IOptions<LlmOptions> options, ILogger logger)
    {
        _http = http;
        _logger = logger;
        Options = options.Value;
    }

    protected LlmOptions Options { get; }

    public bool IsConfigured => !string.IsNullOrWhiteSpace(Options.ApiKey);

    protected abstract HttpRequestMessage CreateRequest(LlmRequest request);

    protected abstract string ReadAnswer(JsonElement root);

    public async Task<string> CompleteAsync(LlmRequest request, CancellationToken ct)
    {
        using var message = CreateRequest(request);

        try
        {
            using var response = await _http.SendAsync(message, ct);
            var json = await response.Content.ReadAsStringAsync(ct);

            if (!response.IsSuccessStatusCode)
            {
                // The provider's error body can help you debug, but it stays in the server log.
                _logger.LogError("LLM request failed with {Status}: {Body}", (int)response.StatusCode, json);
                throw new AppException(502, "The AI service returned an error. Check the server log for details.");
            }

            try
            {
                using var document = JsonDocument.Parse(json);
                return ReadAnswer(document.RootElement);
            }
            catch (Exception ex) when (ex is JsonException or KeyNotFoundException or InvalidOperationException)
            {
                _logger.LogError(ex, "Could not read the LLM response: {Body}", json);
                throw new AppException(502, "The AI service sent a reply that could not be read.");
            }
        }
        catch (HttpRequestException ex)
        {
            _logger.LogError(ex, "Could not reach the LLM service");
            throw new AppException(502, "Could not reach the AI service. Check your network and try again.");
        }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested)
        {
            throw new AppException(504, "The AI service took too long to answer. Try again.");
        }
    }
}

/// <summary>Calls the Anthropic Messages API over plain HTTP so you can see exactly what is sent.</summary>
public class AnthropicLlmClient : HttpLlmClient
{
    public AnthropicLlmClient(HttpClient http, IOptions<LlmOptions> options, ILogger<AnthropicLlmClient> logger)
        : base(http, options, logger)
    {
    }

    protected override HttpRequestMessage CreateRequest(LlmRequest request)
    {
        var body = new
        {
            model = Options.Model,
            max_tokens = Options.MaxTokens,
            system = request.SystemPrompt,
            messages = request.Messages.Select(m => new { role = m.Role, content = m.Content }).ToList()
        };

        var message = new HttpRequestMessage(HttpMethod.Post, "v1/messages")
        {
            Content = JsonContent.Create(body)
        };
        message.Headers.Add("x-api-key", Options.ApiKey);
        message.Headers.Add("anthropic-version", "2023-06-01");
        return message;
    }

    protected override string ReadAnswer(JsonElement root)
    {
        // The reply is a list of content blocks; the answer is the text blocks joined together.
        var text = new StringBuilder();
        foreach (var block in root.GetProperty("content").EnumerateArray())
        {
            if (block.TryGetProperty("type", out var type) && type.GetString() == "text")
            {
                text.Append(block.GetProperty("text").GetString());
            }
        }

        return text.ToString();
    }
}

/// <summary>
/// Calls an OpenAI style Chat Completions endpoint. Set Llm:BaseUrl to use any compatible
/// server (for example a local Ollama or LM Studio) instead of api.openai.com.
/// </summary>
public class OpenAiLlmClient : HttpLlmClient
{
    public OpenAiLlmClient(HttpClient http, IOptions<LlmOptions> options, ILogger<OpenAiLlmClient> logger)
        : base(http, options, logger)
    {
    }

    protected override HttpRequestMessage CreateRequest(LlmRequest request)
    {
        // Unlike Anthropic, the system prompt is just the first message in the list.
        var messages = new List<object> { new { role = "system", content = request.SystemPrompt } };
        messages.AddRange(request.Messages.Select(m => (object)new { role = m.Role, content = m.Content }));

        // No output token cap is sent: OpenAI renamed that field for newer models and compatible
        // servers differ, and the prompt already asks for concise answers.
        var body = new { model = Options.Model, messages };

        var message = new HttpRequestMessage(HttpMethod.Post, "chat/completions")
        {
            Content = JsonContent.Create(body)
        };
        message.Headers.Authorization = new AuthenticationHeaderValue("Bearer", Options.ApiKey);
        return message;
    }

    protected override string ReadAnswer(JsonElement root)
    {
        var content = root.GetProperty("choices")[0].GetProperty("message").GetProperty("content");
        return content.ValueKind == JsonValueKind.String ? content.GetString() ?? string.Empty : string.Empty;
    }
}
