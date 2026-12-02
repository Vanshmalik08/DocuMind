import { api } from "./api";
import type { AuthResponse, LoginRequest, RegisterRequest, UserDto } from "../types";

export const authService = {
  async register(body: RegisterRequest): Promise<AuthResponse> {
    const { data } = await api.post<AuthResponse>("/auth/register", body);
    return data;
  },
  async login(body: LoginRequest): Promise<AuthResponse> {
    const { data } = await api.post<AuthResponse>("/auth/login", body);
    return data;
  },
  async me(signal?: AbortSignal): Promise<UserDto> {
    const { data } = await api.get<UserDto>("/auth/me", { signal });
    return data;
  },
};
