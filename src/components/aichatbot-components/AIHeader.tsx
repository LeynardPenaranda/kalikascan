import { FC } from "react";
import { StyleSheet, View, Text, Image } from "react-native";
import { s, vs } from "react-native-size-matters";
import { AppColors } from "../../styles/colors";
import AppheaderText from "../ui/AppheaderText";

interface Props {}

const AIHeader: FC<Props> = (props) => {
  return (
    <View style={styles.container}>
      <Image
        source={require("../../assets/ai/Florin.png")}
        style={styles.aiImage}
      />
      <AppheaderText style={{ fontSize: s(45), color: "white" }}>
        Florin.
      </AppheaderText>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: "100%",
    height: vs(60),
    backgroundColor: AppColors.button,
    alignItems: "flex-start",
    justifyContent: "center",
    flexDirection: "row",
    gap: s(10),
  },
  aiImage: {
    width: s(50),
    height: vs(50),
    marginLeft: s(20),
  },
});

export default AIHeader;
