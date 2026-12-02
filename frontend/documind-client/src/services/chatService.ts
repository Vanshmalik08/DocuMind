import { api } from "./api";
import type { AskRequest, AskResponse, ConversationDto, MessageDto } from "../types";

export const chatService = {
  async ask(body: AskRequest, signal?: AbortSignal): Promise<AskResponse> {
    const { data } = await api.post<AskResponse>("/chat/ask", body, {
      signal,
      timeout: 120_000, // the LLM can take a while
    });
    return data;
  },

  async conversations(search?: string, signal?: AbortSignal): Promise<ConversationDto[]> {
    const term = search?.trim();
    const { data } = await api.get<ConversationDto[]>("/chat/conversations", {
      params: term ? { search: term } : undefined,
      signal,
    });
    return data;
  },

  async messages(conversationId: number, signal?: AbortSignal): Promise<MessageDto[]> {
    const { data } = await api.get<MessageDto[]>(`/chat/${conversationId}/messages`, { signal });
    return data;
  },

  async remove(conversationId: number): Promise<void> {
    await api.delete(`/chat/${conversationId}`);
  },
};
