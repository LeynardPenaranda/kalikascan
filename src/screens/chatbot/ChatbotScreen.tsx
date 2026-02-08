import { FC } from "react";
import { StyleSheet, View, Text } from "react-native";

interface Props {}

const ChatbotScreen: FC<Props> = (props) => {
  return (
    <View style={styles.container}>
      <Text>ChatbotScreen</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {},
});

export default ChatbotScreen;
