// Client-side checks mirror the API rules in docs/API_CONTRACT.md. The server
// stays the authority; these only save a round trip and give instant feedback.

/** Upload rules from docs/API_CONTRACT.md: .pdf, .docx and .txt, up to 10 MB. */
export const ACCEPTED_EXTENSIONS = [".pdf", ".docx", ".txt"] as const;
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateFullName(value: string): string | null {
  const name = value.trim();
  if (!name) return "Enter your full name.";
  if (name.length > 100) return "Use 100 characters or fewer for your name.";
  return null;
}

export function validateEmail(value: string): string | null {
  const email = value.trim();
  if (!email) return "Enter your email address.";
  if (!EMAIL_PATTERN.test(email)) return "Enter a valid email address, like name@example.com.";
  return null;
}

/** Registration rules: at least 8 characters, with an upper case letter, a lower case letter and a digit. */
export function validateNewPassword(value: string): string | null {
  if (!value) return "Choose a password.";
  if (value.length < 8) return "Use at least 8 characters.";
  if (!/[A-Z]/.test(value)) return "Add at least one upper case letter.";
  if (!/[a-z]/.test(value)) return "Add at least one lower case letter.";
  if (!/\d/.test(value)) return "Add at least one number.";
  return null;
}

export function validateRequiredPassword(value: string): string | null {
  return value ? null : "Enter your password.";
}

export function compact(errors: Record<string, string | null>): Record<string, string> {
  return Object.fromEntries(Object.entries(errors).filter((entry): entry is [string, string] => entry[1] !== null));
}
