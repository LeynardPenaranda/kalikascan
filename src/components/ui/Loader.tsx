import { FC } from "react";
import { StyleSheet, View, ActivityIndicator, Image } from "react-native";
import { AppColors } from "../../styles/colors";

import { s, vs } from "react-native-size-matters";
import PartnershipLogoRow from "./PartnershipLogoRow";

interface Props {}

const Loader: FC<Props> = () => {
  return (
    <View style={styles.container}>
      <Image
        source={require("../../assets/images/kalikascan-logo.png")}
        style={{ width: s(130), height: vs(130) }}
        resizeMode="contain"
      />
      <ActivityIndicator size="large" color={AppColors.button ?? "#2E7D32"} />
      <PartnershipLogoRow />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.9)",
    gap: s(20),
  },
});

export default Loader;
