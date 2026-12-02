import { api } from "./api";
import type { DocumentDto, DocumentTextDto } from "../types";

export const documentService = {
  async list(search?: string, signal?: AbortSignal): Promise<DocumentDto[]> {
    const term = search?.trim();
    const { data } = await api.get<DocumentDto[]>("/documents", {
      params: term ? { search: term } : undefined,
      signal,
    });
    return data;
  },

  async get(id: number, signal?: AbortSignal): Promise<DocumentDto> {
    const { data } = await api.get<DocumentDto>(`/documents/${id}`, { signal });
    return data;
  },

  async upload(file: File, onProgress?: (percent: number) => void, signal?: AbortSignal): Promise<DocumentDto> {
    const form = new FormData();
    form.append("file", file);
    const { data } = await api.post<DocumentDto>("/documents/upload", form, {
      signal,
      timeout: 5 * 60_000, // extraction and embeddings run before the response
      onUploadProgress: (event) => {
        if (event.total) onProgress?.(Math.round((event.loaded / event.total) * 100));
      },
    });
    return data;
  },

  /** Fetched as a blob because the endpoint needs the bearer header; a plain <iframe src> cannot send it. */
  async file(id: number, signal?: AbortSignal): Promise<Blob> {
    const { data } = await api.get<Blob>(`/documents/${id}/file`, { responseType: "blob", signal });
    return data;
  },

  async text(id: number, signal?: AbortSignal): Promise<DocumentTextDto> {
    const { data } = await api.get<DocumentTextDto>(`/documents/${id}/text`, { signal });
    return data;
  },

  async remove(id: number): Promise<void> {
    await api.delete(`/documents/${id}`);
  },
};
