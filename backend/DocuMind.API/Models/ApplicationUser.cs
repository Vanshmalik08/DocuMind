using Microsoft.AspNetCore.Identity;

namespace DocuMind.API.Models;

/// <summary>
/// ASP.NET Core Identity user. Identity supplies Id, Email, PasswordHash, lockout and more;
/// we only add what the blueprint needs on top.
/// </summary>
public class ApplicationUser : IdentityUser
{
    public string FullName { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public List<Document> Documents { get; set; } = new();
    public List<Conversation> Conversations { get; set; } = new();
}
