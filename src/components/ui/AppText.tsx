import { FC, ReactNode } from "react";
import { StyleSheet, View, Text, TextStyle, StyleProp } from "react-native";
import { AppColors } from "../../styles/colors";
import { s } from "react-native-size-matters";

interface Props {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
}

const AppText: FC<Props> = ({ children, style }) => {
  return (
    <View style={styles.container}>
      <Text style={[styles.text, style]}>{children}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {},
  text: {
    fontSize: s(15),
    color: AppColors.text,
    fontFamily: "Poppins-Light",
  },
});

export default AppText;
