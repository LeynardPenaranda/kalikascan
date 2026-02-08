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

      // Persist to local storage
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
  },
});

export const { setUserData, clearUserData } = userSlice.actions;
export default userSlice.reducer;
