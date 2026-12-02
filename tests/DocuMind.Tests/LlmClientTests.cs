using System.Net;
using System.Text;
using System.Text.Json;
using DocuMind.API.Helpers;
using DocuMind.API.Services;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace DocuMind.Tests;

/// <summary>
/// These tests never call a real AI service. A stub HTTP handler plays the provider, so we can check
/// exactly what we send and how we react to good, bad and broken replies.
/// </summary>
public class LlmClientTests
{
    private sealed class StubHandler : HttpMessageHandler
    {
        private readonly Func<HttpResponseMessage> _respond;

        public StubHandler(Func<HttpResponseMessage> respond)
        {
            _respond = respond;
        }

        public string? Path { get; private set; }
        public string? Method { get; private set; }
        public string Body { get; private set; } = string.Empty;
        public string? ApiKeyHeader { get; private set; }
        public string? VersionHeader { get; private set; }
        public string? Authorization { get; private set; }

        protected override async Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request, CancellationToken cancellationToken)
        {
            // Capture everything now: the client disposes the request as soon as the call returns.
            Path = request.RequestUri?.AbsolutePath;
            Method = request.Method.Method;
            Body = request.Content is null ? string.Empty : await request.Content.ReadAsStringAsync(cancellationToken);
            ApiKeyHeader = request.Headers.TryGetValues("x-api-key", out var key) ? key.First() : null;
            VersionHeader = request.Headers.TryGetValues("anthropic-version", out var version) ? version.First() : null;
            Authorization = request.Headers.Authorization?.ToString();
            return _respond();
        }
    }

    private static HttpResponseMessage Reply(HttpStatusCode status, string json) =>
        new(status) { Content = new StringContent(json, Encoding.UTF8, "application/json") };

    private static LlmRequest SampleRequest() => new(
        "system rules",
        new List<LlmMessage>
        {
            new("user", "first question"),
            new("assistant", "first answer"),
            new("user", "follow up")
        });

    private static IOptions<LlmOptions> OptionsWith(string apiKey = "secret-key") =>
        Options.Create(new LlmOptions { ApiKey = apiKey, Model = "test-model", MaxTokens = 77 });

    private static AnthropicLlmClient Anthropic(StubHandler handler, string apiKey = "secret-key") =>
        new(new HttpClient(handler) { BaseAddress = new Uri("https://api.anthropic.com/") },
            OptionsWith(apiKey), NullLogger<AnthropicLlmClient>.Instance);

    private static OpenAiLlmClient OpenAi(StubHandler handler) =>
        new(new HttpClient(handler) { BaseAddress = new Uri("https://api.openai.com/v1/") },
            OptionsWith(), NullLogger<OpenAiLlmClient>.Instance);

    // ---- Anthropic ---------------------------------------------------------------------------

    [Fact]
    public async Task Anthropic_SendsAMessagesApiRequestAndJoinsTheTextBlocks()
    {
        var handler = new StubHandler(() => Reply(HttpStatusCode.OK,
            """{"content":[{"type":"text","text":"Hello "},{"type":"thinking","text":"ignored"},{"type":"text","text":"world"}]}"""));

        var answer = await Anthropic(handler).CompleteAsync(SampleRequest(), CancellationToken.None);

        Assert.Equal("Hello world", answer);
        Assert.Equal("POST", handler.Method);
        Assert.Equal("/v1/messages", handler.Path);
        Assert.Equal("secret-key", handler.ApiKeyHeader);
        Assert.Equal("2023-06-01", handler.VersionHeader);

        using var body = JsonDocument.Parse(handler.Body);
        var root = body.RootElement;
        Assert.Equal("test-model", root.GetProperty("model").GetString());
        Assert.Equal(77, root.GetProperty("max_tokens").GetInt32());
        Assert.Equal("system rules", root.GetProperty("system").GetString());
        Assert.Equal(3, root.GetProperty("messages").GetArrayLength());
        Assert.Equal("assistant", root.GetProperty("messages")[1].GetProperty("role").GetString());
        Assert.Equal("follow up", root.GetProperty("messages")[2].GetProperty("content").GetString());
    }

    [Fact]
    public void IsConfigured_DependsOnTheApiKey()
    {
        var handler = new StubHandler(() => Reply(HttpStatusCode.OK, "{}"));

        Assert.True(Anthropic(handler, "a-key").IsConfigured);
        Assert.False(Anthropic(handler, "").IsConfigured);
    }

    // ---- OpenAI ------------------------------------------------------------------------------

    [Fact]
    public async Task OpenAi_SendsTheSystemPromptAsTheFirstMessageAndReadsTheFirstChoice()
    {
        var handler = new StubHandler(() => Reply(HttpStatusCode.OK,
            """{"choices":[{"message":{"role":"assistant","content":"Twenty days."}}]}"""));

        var answer = await OpenAi(handler).CompleteAsync(SampleRequest(), CancellationToken.None);

        Assert.Equal("Twenty days.", answer);
        Assert.Equal("/v1/chat/completions", handler.Path);
        Assert.Equal("Bearer secret-key", handler.Authorization);

        using var body = JsonDocument.Parse(handler.Body);
        var messages = body.RootElement.GetProperty("messages");
        Assert.Equal("test-model", body.RootElement.GetProperty("model").GetString());
        Assert.Equal(4, messages.GetArrayLength());
        Assert.Equal("system", messages[0].GetProperty("role").GetString());
        Assert.Equal("system rules", messages[0].GetProperty("content").GetString());
        Assert.Equal("first question", messages[1].GetProperty("content").GetString());
    }

    [Fact]
    public async Task OpenAi_ReturnsAnEmptyAnswerWhenTheContentIsNull()
    {
        var handler = new StubHandler(() => Reply(HttpStatusCode.OK,
            """{"choices":[{"message":{"role":"assistant","content":null}}]}"""));

        var answer = await OpenAi(handler).CompleteAsync(SampleRequest(), CancellationToken.None);

        Assert.Equal(string.Empty, answer);
    }

    // ---- Failure handling (shared by both providers) -----------------------------------------

    [Fact]
    public async Task ProviderErrors_BecomeA502WithoutLeakingTheProviderBody()
    {
        var handler = new StubHandler(() => Reply(HttpStatusCode.Unauthorized, """{"error":"invalid key sk-LEAKED"}"""));

        var ex = await Assert.ThrowsAsync<AppException>(
            () => Anthropic(handler).CompleteAsync(SampleRequest(), CancellationToken.None));

        Assert.Equal(502, ex.StatusCode);
        Assert.DoesNotContain("sk-LEAKED", ex.Message);
    }

    [Theory]
    [InlineData("this is not json")]
    [InlineData("""{"unexpected":"shape"}""")]
    public async Task UnreadableReplies_BecomeA502(string body)
    {
        var handler = new StubHandler(() => Reply(HttpStatusCode.OK, body));

        var ex = await Assert.ThrowsAsync<AppException>(
            () => OpenAi(handler).CompleteAsync(SampleRequest(), CancellationToken.None));

        Assert.Equal(502, ex.StatusCode);
    }

    [Fact]
    public async Task NetworkFailures_BecomeA502()
    {
        var handler = new StubHandler(() => throw new HttpRequestException("connection refused"));

        var ex = await Assert.ThrowsAsync<AppException>(
            () => Anthropic(handler).CompleteAsync(SampleRequest(), CancellationToken.None));

        Assert.Equal(502, ex.StatusCode);
        Assert.DoesNotContain("connection refused", ex.Message);
    }

    [Fact]
    public async Task Timeouts_BecomeA504()
    {
        var handler = new StubHandler(() => throw new TaskCanceledException("timed out"));

        var ex = await Assert.ThrowsAsync<AppException>(
            () => Anthropic(handler).CompleteAsync(SampleRequest(), CancellationToken.None));

        Assert.Equal(504, ex.StatusCode);
    }
}
