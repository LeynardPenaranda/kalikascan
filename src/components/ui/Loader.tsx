import { FC } from "react";
import { StyleSheet, View, ActivityIndicator, Image } from "react-native";
import { AppColors } from "../../styles/colors";
import KalikasanLogo from "../../assets/images/KalikaScanLogo";
import { s } from "react-native-size-matters";

interface Props {}

const Loader: FC<Props> = () => {
  return (
    <View style={styles.container}>
      <KalikasanLogo />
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
    gap: s(10),
  },
});

export default Loader;
