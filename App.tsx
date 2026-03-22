import { Platform, StyleSheet, useColorScheme } from "react-native";
import { StatusBar } from "expo-status-bar";
import {
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { NavigationContainer } from "@react-navigation/native";
import FlashMessage from "react-native-flash-message";
import MainAppStack from "./src/navigation/MainAppStack";
import { Provider } from "react-redux";
import { persistor, store } from "./src/store/store";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { PersistGate } from "redux-persist/integration/react";
import { setupNotificationsUI } from "./src/config/notifications";

SplashScreen.preventAutoHideAsync();

export default function App() {
  const colorScheme = useColorScheme();
  const statusBarStyle = colorScheme === "dark" ? "light" : "dark";
  const rootBackground = colorScheme === "dark" ? "#111111" : "#ffffff";

  useEffect(() => {
    setupNotificationsUI();
  }, []);
  const [fontsLoaded] = useFonts({
    "Poppins-Light": require("./src/assets/fonts/Poppins-Light.ttf"),
    "Poppins-Medium": require("./src/assets/fonts/Poppins-Medium.ttf"),
    "Poppins-Bold": require("./src/assets/fonts/Poppins-Bold.ttf"),
    "Poppins-BlackItalic": require("./src/assets/fonts/Poppins-BlackItalic.ttf"),
    "Poppins-BoldItalic": require("./src/assets/fonts/Poppins-BoldItalic.ttf"),
    "Poppins-ExtraBoldItalic": require("./src/assets/fonts/Poppins-ExtraBoldItalic.ttf"),
    "Poppins-Italic": require("./src/assets/fonts/Poppins-Italic.ttf"),
    "Poppins-SemiBoldItalic": require("./src/assets/fonts/Poppins-SemiBoldItalic.ttf"),
  });

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) {
    return null; // 👈 critical
  }

  return (
    <SafeAreaProvider>
      <StatusBar
        style={statusBarStyle}
        translucent={Platform.OS === "android"}
        backgroundColor={Platform.OS === "android" ? "transparent" : undefined}
      />
      <Provider store={store}>
        <PersistGate persistor={persistor}>
          <SafeAreaView style={[styles.container, { backgroundColor: rootBackground }]}>
            <NavigationContainer>
              <AppFlashMessage />
              <MainAppStack />
            </NavigationContainer>
          </SafeAreaView>
        </PersistGate>
      </Provider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

// Create a small component for FlashMessage
const AppFlashMessage = () => {
  const insets = useSafeAreaInsets();

  return (
    <FlashMessage
      position="top"
      statusBarHeight={insets.top} // ← pushes it below the notch
      floating={true} // optional, gives that floating card look
      style={{ marginTop: 0 }} // margin handled by statusBarHeight
    />
  );
};
