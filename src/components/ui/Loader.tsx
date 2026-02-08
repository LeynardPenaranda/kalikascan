import { FC } from "react";
import { StyleSheet, View, ActivityIndicator } from "react-native";
import { AppColors } from "../../styles/colors";

interface Props {}

const Loader: FC<Props> = () => {
  return (
    <View style={styles.container}>
      <ActivityIndicator
        size="large"
        color={AppColors.button ?? "#2E7D32"} // fallback green
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.9)", // optional overlay feel
  },
});

export default Loader;
