import { FC } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ViewStyle,
  StyleProp,
  TextStyle,
  ActivityIndicator,
} from "react-native";
import { s, vs } from "react-native-size-matters";
import { AppColors } from "../../styles/colors";

interface Props {
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  styleTitle?: StyleProp<TextStyle>;
  title: string;
  isLoading?: boolean;
  loadingText?: string;
}

const AppButton: FC<Props> = ({
  style,
  onPress,
  title,
  styleTitle,
  isLoading,
  loadingText,
}) => {
  return (
    <TouchableOpacity
      style={[styles.container, style]}
      onPress={onPress}
      disabled={isLoading} // disable button while loading
    >
      {isLoading ? (
        <View
          style={{
            justifyContent: "center",
            alignItems: "center",
            gap: s(10),
            flexDirection: "row",
          }}
        >
          <ActivityIndicator
            size="small"
            color="#5df11d" // slightly lighter green than button #569033
          />
          <Text style={[styles.text, { color: "#f3f3f3" }]}>{loadingText}</Text>
        </View>
      ) : (
        <Text style={[styles.text, styleTitle]}>{title}</Text>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    width: "100%",
    height: vs(56),
    borderRadius: vs(10),
    backgroundColor: AppColors.button, // main green button
    alignItems: "center",
    justifyContent: "center",
  },
  text: {
    fontFamily: "Poppins-Medium",
    fontSize: s(20),
    color: "white",
    letterSpacing: 1,
  },
});

export default AppButton;
