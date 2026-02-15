// store.ts
import { configureStore } from "@reduxjs/toolkit";
import { combineReducers } from "@reduxjs/toolkit";
import userSlice from "./reducers/userSlice";
import scanImagesSlice from "./reducers/scanImagesSlice";
import settingsSlice from "./reducers/settingsSlice";
import healthAssessmentSlice from "./reducers/healthAssessmentSlice";

import {
  persistStore,
  persistReducer,
  FLUSH,
  REHYDRATE,
  PAUSE,
  PERSIST,
  PURGE,
  REGISTER,
} from "redux-persist";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Combine all slices
const rootReducer = combineReducers({
  userSlice,
  scanImagesSlice,
  settingsSlice,
  healthAssessmentSlice,
});

// Persist config
const persistConfig = {
  key: "kalikascan-persisted",
  storage: AsyncStorage,
  whitelist: [
    "userSlice",
    "scanImagesSlice",
    "settingsSlice",
    "healthAssessmentSlice",
  ], // add slices to make it persisted or stored in localStorage
};

// Wrap combined reducer
const persistedReducer = persistReducer(persistConfig, rootReducer);

// Create store
export const store = configureStore({
  reducer: persistedReducer, // ✅ pass the persisted root reducer here
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
      },
    }),
});

//  Persistor
export const persistor = persistStore(store);

//  RootState type
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
