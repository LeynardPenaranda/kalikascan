import { FC } from "react";
import { StyleSheet, View, Image } from "react-native";
import { s } from "react-native-size-matters";

interface Props {}

const PartnershipLogoRow: FC<Props> = (props) => {
  return (
    <View style={styles.allLogoContainer}>
      <Image
        source={require("../../assets/images/ssu-logo.png")}
        style={{ width: 60, height: 60 }}
      />

      <Image
        source={require("../../assets/images/esrdc-logo.png")}
        style={{ width: 60, height: 60 }}
      />

      <Image
        source={require("../../assets/images/cas-logo.png")}
        style={{ width: 60, height: 60 }}
      />

      <Image
        source={require("../../assets/images/coed-logo.png")}
        style={{ width: 60, height: 60 }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  allLogoContainer: {
    flexDirection: "row",
    gap: s(25),
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
});

export default PartnershipLogoRow;
