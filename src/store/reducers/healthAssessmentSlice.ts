import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import type { RootState } from "../../store/store";
import type {
  HealthAssessmentSummary,
  LatLng,
} from "../../types/healthAssessments";
import { healthAssessPlant } from "../../api/postHealthAssessment";

import { uploadManyToCloudinaryHealthAssessment } from "../../api/cloudinary/healthAssessmentUploads";
import { saveHealthAssessmentScan } from "../../api/fetch-firebase-docs/healthAssessmentScans";

type Status = "idle" | "loading" | "succeeded" | "failed";

type State = {
  status: Status;
  error: string | null;
  lastHealthScan: HealthAssessmentSummary | null;
  activeRunId: string | null;
  lastSavedId: string | null;
};

const initialState: State = {
  status: "idle",
  error: null,
  lastHealthScan: null,
  activeRunId: null,
  lastSavedId: null,
};

function normalizeProbability(raw: any): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const n = raw > 1 ? raw / 100 : raw;
  return Math.max(0, Math.min(1, n));
}

export const runHealthAssessment = createAsyncThunk(
  "healthAssessment/run",
  async (args: {
    uid: string;
    imagesUri: string[];
    imagesBase64: string[];
    location: LatLng;
    runId: string;
  }) => {
    // 1) call Plant.id using base64
    const data = await healthAssessPlant({
      imagesBase64: args.imagesBase64,
      latitude: args.location.latitude,
      longitude: args.location.longitude,
      similarImages: true,
    });

    // 2) upload local image URIs to Cloudinary BEFORE saving to Firebase
    const cloudUrls = await uploadManyToCloudinaryHealthAssessment(
      args.imagesUri,
    );

    const suggestions = data.result?.disease?.suggestions ?? [];
    const topDisease = suggestions.length ? suggestions[0] : null;

    const isPlantProbability = normalizeProbability(
      data.result?.is_plant?.probability,
    );
    const isHealthyProbability = normalizeProbability(
      data.result?.is_healthy?.probability,
    );

    const isHealthyBinary =
      typeof data.result?.is_healthy?.binary === "boolean"
        ? data.result?.is_healthy?.binary
        : null;

    //  MUST MATCH your HealthAssessmentSummary type exactly
    const summary: HealthAssessmentSummary = {
      runId: args.runId,
      imageUrls: cloudUrls,
      location: args.location,

      // plant.id calls it "access_token" in response
      accessToken: data.access_token ?? null,

      isPlantProbability,
      isHealthyBinary,
      isHealthyProbability,

      topDisease,
      diseaseSuggestions: suggestions,

      questionText: data.result?.disease?.question?.text ?? null,

      //  required by your type
      response: data,
    };

    // 3) save to Firestore AFTER Cloudinary upload succeeds
    const savedId = await saveHealthAssessmentScan({
      uid: args.uid,
      summary,
    });

    return { summary, savedId };
  },
);

const healthAssessmentSlice = createSlice({
  name: "healthAssessment",
  initialState,
  reducers: {
    resetHealthAssessmentState(state) {
      state.status = "idle";
      state.error = null;
      state.lastHealthScan = null;
      state.activeRunId = null;
      state.lastSavedId = null;
    },
    setActiveRunId(state, action: PayloadAction<string>) {
      state.activeRunId = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(runHealthAssessment.pending, (state) => {
        state.status = "loading";
        state.error = null;
        state.lastSavedId = null;
      })
      .addCase(runHealthAssessment.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.lastHealthScan = action.payload.summary;
        state.lastSavedId = action.payload.savedId;
        state.error = null;
      })
      .addCase(runHealthAssessment.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.error.message ?? "Health assessment failed.";
      });
  },
});

export const { resetHealthAssessmentState, setActiveRunId } =
  healthAssessmentSlice.actions;

export const selectHealthAssessment = (s: RootState) => s.healthAssessmentSlice;

export default healthAssessmentSlice.reducer;
