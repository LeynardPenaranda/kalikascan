import { createStackNavigator } from "@react-navigation/stack";
import SignInScreen from "../../screens/AuthScreens/SignInScreen";
import SignUpScreen from "../../screens/AuthScreens/SignUpScreen";
import IntroScreen from "../../screens/AuthScreens/IntroScreen";

const Stack = createStackNavigator();

export default function AuthStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
      initialRouteName="IntroScreen"
    >
      <Stack.Screen name="IntroScreen" component={IntroScreen} />
      <Stack.Screen name="SignInScreen" component={SignInScreen} />
      <Stack.Screen name="SignUpScreen" component={SignUpScreen} />
    </Stack.Navigator>
  );
}
