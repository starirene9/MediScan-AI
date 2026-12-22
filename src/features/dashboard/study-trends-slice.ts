import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { fetchStudyTrendsApi } from "../../services/apiClient";

export interface StudyTrendPoint {
  date: string;
  formattedDate: string;
  totalStudies: number;
  abnormalCount: number;
}

interface StudyTrendsState {
  trends: StudyTrendPoint[];
  requestId?: string;
  loading: boolean;
  error: string | null;
}

const initialState: StudyTrendsState = {
  trends: [],
  loading: false,
  error: null,
};

export const fetchStudyTrends = createAsyncThunk(
  "studyTrends/fetchStudyTrends",
  async () => fetchStudyTrendsApi(90)
);

export const studyTrendsSlice = createSlice({
  name: "studyTrends",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchStudyTrends.pending, (state, action) => {
        state.requestId = action.meta.requestId;
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchStudyTrends.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.requestId = undefined;
        state.loading = false;
        state.trends = action.payload;
      })
      .addCase(fetchStudyTrends.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.requestId = undefined;
        state.loading = false;
        state.error = action.error.message === "read_timeout" ? "read_timeout" : "read_failed";
      });
  },
});

export default studyTrendsSlice.reducer;
