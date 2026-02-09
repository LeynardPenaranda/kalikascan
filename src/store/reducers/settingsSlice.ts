import { createSlice, PayloadAction } from "@reduxjs/toolkit";

type SettingsState = {
  autoSaveToGallery: boolean;
};

const initialState: SettingsState = {
  autoSaveToGallery: false,
};

const settingsSlice = createSlice({
  name: "settingsSlice",
  initialState,
  reducers: {
    setAutoSaveToGallery(state, action: PayloadAction<boolean>) {
      state.autoSaveToGallery = action.payload;
    },
  },
});

export const { setAutoSaveToGallery } = settingsSlice.actions;
export default settingsSlice.reducer;
