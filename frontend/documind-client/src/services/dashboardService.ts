import { api } from "./api";
import type { DashboardStats } from "../types";

export const dashboardService = {
  async stats(signal?: AbortSignal): Promise<DashboardStats> {
    const { data } = await api.get<DashboardStats>("/dashboard/stats", { signal });
    return data;
  },
};
