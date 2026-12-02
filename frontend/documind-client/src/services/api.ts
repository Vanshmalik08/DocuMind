import axios, { AxiosError, isAxiosError } from "axios";
import type { ProblemDetails } from "../types";
import { getToken } from "./tokenStore";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
  timeout: 60_000,
});

// ---- Unauthorized handling ----
// AuthContext registers a callback here so a 401 anywhere in the app signs the
// user out and sends them to the login page.
let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

const PUBLIC_AUTH_PATHS = ["/auth/login", "/auth/register"];

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.set("Authorization", `Bearer ${token}`);
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (isAxiosError(error) && error.response?.status === 401) {
      const url = error.config?.url ?? "";
      const isPublicAuthCall = PUBLIC_AUTH_PATHS.some((p) => url.endsWith(p));
      if (!isPublicAuthCall) onUnauthorized?.();
    }
    return Promise.reject(error);
  },
);

// ---- Friendly errors ----

export function isCanceled(error: unknown): boolean {
  return axios.isCancel(error) || (isAxiosError(error) && error.code === "ERR_CANCELED");
}

function problemFrom(error: AxiosError): ProblemDetails | null {
  const data = error.response?.data;
  if (data && typeof data === "object" && !(data instanceof Blob)) return data as ProblemDetails;
  return null;
}

const STATUS_MESSAGES: Record<number, string> = {
  400: "Something in that request wasn't valid. Check the details and try again.",
  401: "Your session has ended. Sign in again to continue.",
  403: "You don't have access to that.",
  404: "We couldn't find that. It may have been deleted.",
  413: "That file is larger than 10 MB. Choose a smaller file.",
  415: "That file type isn't supported. Upload a PDF, DOCX or TXT file.",
  429: "You're going a little fast. Wait a moment and try again.",
  502: "The AI service didn't respond. Try asking again in a moment.",
  500: "Something went wrong on our side. Try again in a moment.",
};

/** Turn any thrown value into one sentence the user can act on. */
export function getErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    if (!error.response) {
      return error.code === "ECONNABORTED"
        ? "The request took too long. Try again."
        : "Can't reach the server. Check your connection and try again.";
    }
    const problem = problemFrom(error);
    const status = error.response.status;
    // 400s carry specific, user-readable detail; prefer it. For other statuses prefer our guidance.
    if (status === 400 || status === 413 || status === 415) {
      if (problem?.detail) return problem.detail;
    }
    if (STATUS_MESSAGES[status]) {
      if (problem?.detail && status !== 401 && status < 500) return problem.detail;
      return STATUS_MESSAGES[status];
    }
    return problem?.detail ?? problem?.title ?? "Something went wrong. Try again.";
  }
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong. Try again.";
}

/**
 * Field-level validation errors from a 400 problem details body, keyed by a
 * lower-camel-case field name. ASP.NET may send "Email" or "email", so the key
 * is normalised here.
 */
export function getFieldErrors(error: unknown): Record<string, string> {
  if (!isAxiosError(error)) return {};
  const errors = problemFrom(error)?.errors;
  if (!errors) return {};
  const result: Record<string, string> = {};
  for (const [key, messages] of Object.entries(errors)) {
    if (!messages?.length) continue;
    const name = key.charAt(0).toLowerCase() + key.slice(1);
    result[name] = messages[0];
  }
  return result;
}
