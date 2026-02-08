import { FC } from "react";
import {
  Controller,
  Control,
  FieldValues,
  FieldPath,
  RegisterOptions,
} from "react-hook-form";
import AppInput from "../AppInput";
import { StyleProp, StyleSheet, TextStyle } from "react-native";
import AppText from "../AppText";
import { vs } from "react-native-size-matters";

interface Props<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  rules?: RegisterOptions<T, FieldPath<T>>;
  placeholder?: string;
  secureTextEntry?: boolean;
  keyboardType?: "default" | "email-address" | "numeric" | "phone-pad";
  style?: StyleProp<TextStyle>;
}

const AppTextInputController = <T extends FieldValues>({
  control,
  name,
  rules,
  placeholder,
  secureTextEntry,
  keyboardType,
  style,
}: Props<T>) => {
  return (
    <Controller
      control={control}
      name={name}
      rules={rules}
      render={({ field: { onChange, value }, fieldState: { error } }) => (
        <>
          <AppInput
            value={value ?? ""}
            onChangeText={onChange}
            placeholder={placeholder}
            secureTextEntry={secureTextEntry}
            keyboardType={keyboardType}
            inputStyle={[style, error && styles.errorInput]}
          />

          {error && <AppText style={styles.textError}>{error.message}</AppText>}
        </>
      )}
    />
  );
};
const styles = StyleSheet.create({
  errorInput: { borderColor: "red", borderWidth: 2 },
  textError: { color: "red", marginBottom: vs(10) },
});
export default AppTextInputController;
