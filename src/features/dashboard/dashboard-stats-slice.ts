import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { fetchDashboardStatsApi } from "../../services/apiClient";

export interface DashboardStats {
  totalStudies: number;
  pendingReview: number;
  abnormalCount: number;
  avgConfidence: number;
  overrideRate: number;
  reviewedCount: number;
  timestamp: string;
}

export interface FindingDistribution {
  label: string;
  count: number;
}

interface DashboardStatsState {
  stats: DashboardStats;
  findingDistribution: FindingDistribution[];
  requestId?: string;
  loading: boolean;
  error: string | null;
}

const emptyStats: DashboardStats = {
  totalStudies: 0,
  pendingReview: 0,
  abnormalCount: 0,
  avgConfidence: 0,
  overrideRate: 0,
  reviewedCount: 0,
  timestamp: "",
};

const initialState: DashboardStatsState = {
  stats: emptyStats,
  findingDistribution: [
    { label: "Normal", count: 0 },
    { label: "Nodule", count: 0 },
    { label: "Pneumonia", count: 0 },
    { label: "Other", count: 0 },
  ],
  loading: false,
  error: null,
};

export const fetchDashboardStats = createAsyncThunk(
  "dashboardStats/fetchDashboardStats",
  async () => fetchDashboardStatsApi()
);

export const dashboardStatsSlice = createSlice({
  name: "dashboardStats",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchDashboardStats.pending, (state, action) => {
        state.requestId = action.meta.requestId;
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchDashboardStats.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.requestId = undefined;
        state.loading = false;
        state.stats = action.payload.stats;
        state.findingDistribution = action.payload.findingDistribution;
      })
      .addCase(fetchDashboardStats.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.requestId = undefined;
        state.loading = false;
        state.error = action.error.message === "read_timeout" ? "read_timeout" : "read_failed";
      });
  },
});

export default dashboardStatsSlice.reducer;
