using System.Security.Claims;

namespace DocuMind.API.Helpers;

public static class ClaimsPrincipalExtensions
{
    /// <summary>
    /// The id of the authenticated user, read from the validated JWT.
    /// Never accept a user id from the request body or query string.
    /// </summary>
    public static string GetUserId(this ClaimsPrincipal principal)
    {
        var id = principal.FindFirst("sub")?.Value ?? principal.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(id))
        {
            throw new AppException(StatusCodes.Status401Unauthorized, "You are not signed in.");
        }

        return id;
    }
}
