import { FC } from "react";
import { StyleSheet, View, Text, Image } from "react-native";
import { s, vs } from "react-native-size-matters";
import AppheaderText from "../../components/ui/AppheaderText";

interface Props {}

const EmptyChat: FC<Props> = (props) => {
  return (
    <View style={styles.container}>
      <AppheaderText>Hello fellow adventurer,</AppheaderText>
      <AppheaderText>What can I help you with?</AppheaderText>
      <Image
        source={require("../../assets/ai/Florin.png")}
        style={styles.aiFlorinImage}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  aiFlorinImage: {
    width: s(150),
    height: vs(150),
  },
});

export default EmptyChat;
