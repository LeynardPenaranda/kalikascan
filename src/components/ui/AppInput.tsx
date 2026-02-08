import { FC } from "react";
import {
  StyleSheet,
  TextInput,
  TextStyle,
  StyleProp,
  KeyboardTypeOptions,
} from "react-native";
import { AppColors } from "../../styles/colors";
import { s, vs } from "react-native-size-matters";

interface Props {
  inputStyle?: StyleProp<TextStyle>; // optional
  keyboardType?: KeyboardTypeOptions; // more specific type than string
  value?: string;
  onChangeText?: (text: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
}

const AppInput: FC<Props> = ({
  inputStyle,
  keyboardType,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
}) => {
  return (
    <TextInput
      style={[styles.input, inputStyle]}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      secureTextEntry={secureTextEntry}
      keyboardType={keyboardType}
    />
  );
};

const styles = StyleSheet.create({
  input: {
    width: "100%",
    height: vs(48),
    borderWidth: 1,
    borderColor: AppColors.inputBorder,
    borderRadius: s(10),
    paddingHorizontal: s(20),
    fontSize: s(17),
  },
});

export default AppInput;
