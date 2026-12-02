using System.Text;
using System.Threading.RateLimiting;
using DocuMind.API.Data;
using DocuMind.API.Helpers;
using DocuMind.API.Middleware;
using DocuMind.API.Models;
using DocuMind.API.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

// ---- Configuration -------------------------------------------------------------------------
builder.Services.Configure<JwtOptions>(builder.Configuration.GetSection(JwtOptions.SectionName));
builder.Services.Configure<StorageOptions>(builder.Configuration.GetSection(StorageOptions.SectionName));
builder.Services.Configure<LlmOptions>(builder.Configuration.GetSection(LlmOptions.SectionName));

// Make the upload folder absolute so it does not depend on the working directory.
builder.Services.PostConfigure<StorageOptions>(options =>
{
    if (!Path.IsPathRooted(options.RootPath))
    {
        options.RootPath = Path.Combine(builder.Environment.ContentRootPath, options.RootPath);
    }
});

var jwt = builder.Configuration.GetSection(JwtOptions.SectionName).Get<JwtOptions>() ?? new JwtOptions();
if (string.IsNullOrWhiteSpace(jwt.Key) || jwt.Key.Length < 32)
{
    throw new InvalidOperationException(
        "Jwt:Key is missing or shorter than 32 characters. Set it with: " +
        "dotnet user-secrets set \"Jwt:Key\" \"<a random string of 32 or more characters>\"");
}

// ---- Database and identity -----------------------------------------------------------------
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
if (string.IsNullOrWhiteSpace(connectionString))
{
    throw new InvalidOperationException(
        "ConnectionStrings:DefaultConnection is missing. Set it with: " +
        "dotnet user-secrets set \"ConnectionStrings:DefaultConnection\" \"Server=localhost,1433;Database=DocuMind;" +
        "User Id=sa;Password=<your SA password>;TrustServerCertificate=True\"");
}

builder.Services.AddDbContext<AppDbContext>(options => options.UseSqlServer(connectionString));

// AddIdentityCore gives us UserManager (password hashing, lockout) without cookie login pages.
builder.Services
    .AddIdentityCore<ApplicationUser>(options =>
    {
        options.User.RequireUniqueEmail = true;
        options.Password.RequiredLength = 8;
        options.Password.RequireNonAlphanumeric = false;
        options.Lockout.MaxFailedAccessAttempts = 5;
        options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(10);
    })
    .AddEntityFrameworkStores<AppDbContext>();

// ---- Authentication (JWT bearer) -----------------------------------------------------------
builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.MapInboundClaims = false; // keep claim names as written in the token ("sub", "email")
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwt.Issuer,
            ValidateAudience = true,
            ValidAudience = jwt.Audience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Key)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromMinutes(1)
        };
    });
builder.Services.AddAuthorization();

// ---- Rate limits ---------------------------------------------------------------------------
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    // Slow down password guessing: 10 auth requests per minute per IP address.
    options.AddPolicy("auth", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1) }));

    // Limit uploads to 20 per minute per signed-in user.
    options.AddPolicy("upload", context => RateLimitPartition.GetFixedWindowLimiter(
        context.User.FindFirst("sub")?.Value ?? context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 20, Window = TimeSpan.FromMinutes(1) }));

    // Questions cost money at the AI provider, so allow 20 per minute per signed-in user.
    options.AddPolicy("chat", context => RateLimitPartition.GetFixedWindowLimiter(
        context.User.FindFirst("sub")?.Value ?? context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 20, Window = TimeSpan.FromMinutes(1) }));
});

// ---- Application services ------------------------------------------------------------------
builder.Services.AddSingleton<ITextExtractor, TextExtractor>();
builder.Services.AddSingleton<IChunkingService, ChunkingService>();
builder.Services.AddSingleton<IRetrievalService, RetrievalService>();
builder.Services.AddScoped<ITokenService, TokenService>();
builder.Services.AddScoped<IDocumentService, DocumentService>();
builder.Services.AddScoped<IChatService, ChatService>();
builder.Services.AddScoped<IDashboardService, DashboardService>();

// Pick the model client from configuration. With no key the app still runs: chat returns the best
// matching excerpts instead of a generated answer.
var llm = builder.Configuration.GetSection(LlmOptions.SectionName).Get<LlmOptions>() ?? new LlmOptions();
if (string.IsNullOrWhiteSpace(llm.ApiKey))
{
    builder.Services.AddSingleton<ILlmClient, NotConfiguredLlmClient>();
}
else
{
    // HttpClient base addresses need a trailing slash, or the relative request path replaces the last segment.
    string AddressOrDefault(string fallback) =>
        string.IsNullOrWhiteSpace(llm.BaseUrl) ? fallback : llm.BaseUrl.Trim().TrimEnd('/') + "/";

    switch (llm.Provider.Trim().ToLowerInvariant())
    {
        case "anthropic":
            builder.Services.AddHttpClient<ILlmClient, AnthropicLlmClient>(client =>
            {
                client.BaseAddress = new Uri(AddressOrDefault("https://api.anthropic.com/"));
                client.Timeout = TimeSpan.FromSeconds(90);
            });
            break;

        case "openai":
            if (llm.Model.StartsWith("claude", StringComparison.OrdinalIgnoreCase))
            {
                throw new InvalidOperationException(
                    "Llm:Provider is OpenAI but Llm:Model is still a Claude model name. Set Llm:Model to an OpenAI model.");
            }

            builder.Services.AddHttpClient<ILlmClient, OpenAiLlmClient>(client =>
            {
                client.BaseAddress = new Uri(AddressOrDefault("https://api.openai.com/v1/"));
                client.Timeout = TimeSpan.FromSeconds(90);
            });
            break;

        default:
            throw new InvalidOperationException(
                $"Llm:Provider \"{llm.Provider}\" is not supported. Use \"Anthropic\" or \"OpenAI\".");
    }
}

// ---- Web layer -----------------------------------------------------------------------------
var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? Array.Empty<string>();
builder.Services.AddCors(options =>
    options.AddDefaultPolicy(policy => policy.WithOrigins(allowedOrigins).AllowAnyHeader().AllowAnyMethod()));

builder.Services.AddControllers();
builder.Services.AddOpenApi();

var app = builder.Build();

// ---- Pipeline (order matters) --------------------------------------------------------------
app.UseMiddleware<ExceptionHandlingMiddleware>();
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();

    // Apply migrations automatically in development only.
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    if (db.Database.GetMigrations().Any())
    {
        await db.Database.MigrateAsync();
    }
    else
    {
        app.Logger.LogWarning(
            "No EF Core migrations found. From the DocuMind.API folder run: dotnet ef migrations add InitialCreate");
    }
}

app.MapControllers();
app.MapGet("/health", () => Results.Ok(new { status = "ok" }));

app.Run();

// Lets integration tests reference the entry point later (WebApplicationFactory<Program>).
public partial class Program
{
}
