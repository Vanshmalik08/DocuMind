using DocuMind.API.DTOs;
using DocuMind.API.Helpers;
using DocuMind.API.Models;
using DocuMind.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace DocuMind.API.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly UserManager<ApplicationUser> _users;
    private readonly ITokenService _tokens;

    public AuthController(UserManager<ApplicationUser> users, ITokenService tokens)
    {
        _users = users;
        _tokens = tokens;
    }

    // Only the two anonymous endpoints are rate limited: they are the ones an attacker can hammer.
    [HttpPost("register")]
    [EnableRateLimiting("auth")]
    public async Task<ActionResult<AuthResponse>> Register(RegisterRequest request)
    {
        var email = request.Email.Trim();
        var user = new ApplicationUser
        {
            UserName = email,
            Email = email,
            FullName = request.FullName.Trim(),
            CreatedAt = DateTime.UtcNow
        };

        // Identity hashes the password and enforces the password and unique-email rules.
        var result = await _users.CreateAsync(user, request.Password);
        if (!result.Succeeded)
        {
            foreach (var error in result.Errors)
            {
                ModelState.AddModelError(FieldFor(error.Code), error.Description);
            }

            return ValidationProblem(ModelState);
        }

        return CreatedAtAction(nameof(Me), BuildResponse(user));
    }

    [HttpPost("login")]
    [EnableRateLimiting("auth")]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest request)
    {
        var user = await _users.FindByEmailAsync(request.Email.Trim());

        // The same message for "no such user", "locked out" and "wrong password" avoids revealing which emails exist.
        if (user is null || await _users.IsLockedOutAsync(user))
        {
            return InvalidCredentials();
        }

        if (!await _users.CheckPasswordAsync(user, request.Password))
        {
            await _users.AccessFailedAsync(user); // repeated failures lock the account for a while
            return InvalidCredentials();
        }

        await _users.ResetAccessFailedCountAsync(user);
        return Ok(BuildResponse(user));
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<ActionResult<UserDto>> Me()
    {
        var user = await _users.FindByIdAsync(User.GetUserId());
        if (user is null)
        {
            return Unauthorized();
        }

        return Ok(new UserDto(user.Id, user.FullName, user.Email ?? string.Empty));
    }

    private AuthResponse BuildResponse(ApplicationUser user)
    {
        var (token, expiresAt) = _tokens.CreateToken(user);
        return new AuthResponse(token, expiresAt, new UserDto(user.Id, user.FullName, user.Email ?? string.Empty));
    }

    // Identity reports errors by code ("PasswordRequiresUpper"). The form needs the field name instead.
    private static string FieldFor(string code) => code switch
    {
        "DuplicateEmail" or "DuplicateUserName" or "InvalidEmail" or "InvalidUserName" => "email",
        _ when code.StartsWith("Password", StringComparison.Ordinal) => "password",
        _ => string.Empty
    };

    private ObjectResult InvalidCredentials() =>
        Problem(statusCode: StatusCodes.Status401Unauthorized, title: "Invalid email or password.");
}
