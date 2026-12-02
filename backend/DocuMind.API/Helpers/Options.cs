namespace DocuMind.API.Helpers;

public class JwtOptions
{
    public const string SectionName = "Jwt";

    public string Issuer { get; set; } = "DocuMind";
    public string Audience { get; set; } = "DocuMind.Client";

    /// <summary>Signing key. Must come from user-secrets or an environment variable, never from source control.</summary>
    public string Key { get; set; } = string.Empty;

    public int ExpiryMinutes { get; set; } = 120;
}

public class StorageOptions
{
    public const string SectionName = "Storage";

    /// <summary>Folder for uploaded files. A relative path is resolved against the content root at startup.</summary>
    public string RootPath { get; set; } = "App_Data/uploads";

    public long MaxFileSizeBytes { get; set; } = 10 * 1024 * 1024;
}

public class LlmOptions
{
    public const string SectionName = "Llm";

    /// <summary>Which provider to call: "Anthropic" or "OpenAI". Ignored while ApiKey is empty.</summary>
    public string Provider { get; set; } = "Anthropic";

    /// <summary>Leave empty to run without an LLM; chat then returns the best matching excerpts.</summary>
    public string ApiKey { get; set; } = string.Empty;

    /// <summary>The model name. It must belong to the chosen provider (for example a claude-... or a gpt-... name).</summary>
    public string Model { get; set; } = "claude-sonnet-5-5";

    /// <summary>
    /// Optional. Replaces the provider's default address, which lets the OpenAI client talk to any
    /// OpenAI-compatible server, such as a local Ollama (http://localhost:11434/v1).
    /// </summary>
    public string BaseUrl { get; set; } = string.Empty;

    /// <summary>Upper limit for the answer length. Sent to Anthropic, which requires it.</summary>
    public int MaxTokens { get; set; } = 1024;

    /// <summary>How many chunks are sent to the model as context.</summary>
    public int TopK { get; set; } = 5;
}
