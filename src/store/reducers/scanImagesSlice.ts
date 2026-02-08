import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { identifyPlantId } from "../../api/plantId";
import { savePlantScan } from "../../api/fetch-firebase-docs/plantScans";
import { uploadManyToCloudinary } from "../../api/cloudinary";
import {
  buildPlantScanSummary,
  type PlantScanSummary,
} from "../../utils/plantIdSummary";

type Location = { latitude: number; longitude: number };

type ScanState = {
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
  lastScan: {
    firestoreId: string;
    summary: PlantScanSummary;
  } | null;
};

const initialState: ScanState = {
  status: "idle",
  error: null,
  lastScan: null,
};

// ✅ Deletes ONLY scanImagesSlice from redux-persist storage
export const resetScanPersisted = createAsyncThunk(
  "scanImages/resetScanPersisted",
  async (_, { rejectWithValue }) => {
    try {
      const rootKey = "persist:kalikascan-persisted"; // ✅ important

      const raw = await AsyncStorage.getItem(rootKey);
      if (!raw) return true;

      const parsed = JSON.parse(raw);

      // remove only scanImagesSlice from the persisted root object
      delete parsed.scanImagesSlice;

      await AsyncStorage.setItem(rootKey, JSON.stringify(parsed));
      return true;
    } catch (err: any) {
      return rejectWithValue(err?.message || "Failed to reset scan storage");
    }
  },
);

export const runPlantScan = createAsyncThunk(
  "scanImages/runPlantScan",
  async (
    params: { uid: string; imagesUri: string[]; location: Location },
    { rejectWithValue },
  ) => {
    try {
      const imageUrls = await uploadManyToCloudinary(params.imagesUri);

      const plantIdResponse = await identifyPlantId({
        imageUrls,
        latitude: params.location.latitude,
        longitude: params.location.longitude,
      });

      const summary = buildPlantScanSummary({
        location: params.location,
        imageUrls,
        plantIdResponse,
      });

      const firestoreId = await savePlantScan({
        uid: params.uid,
        summary,
      });

      return { firestoreId, summary };
    } catch (err: any) {
      const message =
        err?.response?.data?.message ||
        err?.message ||
        "Scan failed. Please try again.";
      return rejectWithValue(message);
    }
  },
);

const scanImagesSlice = createSlice({
  name: "scanImages",
  initialState,
  reducers: {
    resetScanState: (state) => {
      state.status = "idle";
      state.error = null;
      state.lastScan = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(runPlantScan.pending, (state) => {
        state.status = "loading";
        state.error = null;
        state.lastScan = null; // ✅ clears old scan every new scan
      })
      .addCase(runPlantScan.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.lastScan = action.payload;
      })
      .addCase(runPlantScan.rejected, (state, action) => {
        state.status = "failed";
        state.error = (action.payload as string) || "Unknown error";
      })
      .addCase(resetScanPersisted.rejected, (state, action) => {
        state.error =
          (action.payload as string) || "Failed to reset scan storage";
      });
  },
});

export const { resetScanState } = scanImagesSlice.actions;
export default scanImagesSlice.reducer;
