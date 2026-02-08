import { FC } from "react";
import { StyleSheet, View, Text } from "react-native";

const HomeScreen: FC = () => {
  return (
    <View style={styles.container}>
      <Text>HomeScreen</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
  },
});

export default HomeScreen;
