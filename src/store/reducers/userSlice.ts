// store/userSlice.ts
import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import AsyncStorage from "@react-native-async-storage/async-storage";

export interface UserState {
  uid: string | null;
  email: string | null;
  displayName: string | null;
  imageUrl: string | null;
  creationTime?: string | null;
  role: "regular" | "expert" | null;
}

const initialState: UserState = {
  uid: null,
  email: null,
  displayName: null,
  imageUrl: null,
  creationTime: null,
  role: null,
};

// ✅ helper so single-field updates also persist
async function persistUserData(partial: Partial<UserState>) {
  try {
    const raw = await AsyncStorage.getItem("userData");
    const current = raw ? (JSON.parse(raw) as Partial<UserState>) : {};
    const next = { ...current, ...partial };
    await AsyncStorage.setItem("userData", JSON.stringify(next));
  } catch (e) {
    console.log("persistUserData error:", e);
  }
}

const userSlice = createSlice({
  name: "userData",
  initialState,
  reducers: {
    setUserData: (state, action: PayloadAction<UserState>) => {
      state.uid = action.payload.uid;
      state.email = action.payload.email;
      state.displayName = action.payload.displayName;
      state.imageUrl = action.payload.imageUrl;
      state.creationTime = action.payload.creationTime;
      state.role = action.payload.role;

      AsyncStorage.setItem("userData", JSON.stringify(action.payload));
    },

    clearUserData: (state) => {
      state.uid = null;
      state.email = null;
      state.displayName = null;
      state.imageUrl = null;
      state.creationTime = null;
      state.role = null;

      AsyncStorage.removeItem("userData");
    },

    setImageUrl: (state, action: PayloadAction<string | null>) => {
      state.imageUrl = action.payload ?? null;
      persistUserData({ imageUrl: action.payload ?? null });
    },

    setDisplayName: (state, action: PayloadAction<string | null>) => {
      state.displayName = action.payload ?? null;
      persistUserData({ displayName: action.payload ?? null });
    },
  },
});

export const { setUserData, clearUserData, setImageUrl, setDisplayName } =
  userSlice.actions;

export default userSlice.reducer;
