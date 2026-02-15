import { FC } from "react";
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
} from "react-native";
import { s, vs } from "react-native-size-matters";
import { AppColors } from "../../styles/colors";
import { Feather } from "@expo/vector-icons";

interface Props {
  messageValue: string;
  setMessageValue: (message: string) => void;
  onMessageSent: (message: string) => void;
  disabled?: boolean;
}

const ChatInput: FC<Props> = ({
  messageValue,
  setMessageValue,
  onMessageSent,
  disabled,
}) => {
  function sendMessageHandler() {
    if (messageValue.trim().length > 0) {
      onMessageSent(messageValue);
      setMessageValue("");
    }
  }
  return (
    <View style={[styles.container, { paddingBottom: vs(40) }]}>
      <TextInput
        style={styles.input}
        multiline
        numberOfLines={5}
        placeholder="Talk to Florin.."
        value={messageValue}
        onChangeText={setMessageValue}
      />
      <TouchableOpacity
        style={styles.sendBtn}
        onPress={sendMessageHandler}
        disabled={disabled}
      >
        <Feather name="send" size={20} color="white" />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    padding: s(10),
    backgroundColor: "white",
    borderTopWidth: 1,
    borderTopColor: "#cac8c8",
  },
  input: {
    flex: 1,
    backgroundColor: "#bebebe9c",
    paddingHorizontal: s(15),
    paddingVertical: vs(10),
    marginRight: s(10),
    borderRadius: s(10),
    fontFamily: "Poppins-Medium",
  },
  sendBtn: {
    width: s(55),
    height: vs(35),
    borderRadius: s(20),
    backgroundColor: AppColors.button,
    alignItems: "center",
    justifyContent: "center",
  },
});

export default ChatInput;
