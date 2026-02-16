import { FC, ReactNode } from "react";
import { StyleSheet, View, Text, TextStyle, StyleProp } from "react-native";
import { AppColors } from "../../styles/colors";
import { s } from "react-native-size-matters";

interface Props {
  style?: StyleProp<TextStyle>;
  children: ReactNode;
  numberOfLines?: number;
}

const AppheaderText: FC<Props> = ({ style, children, numberOfLines }) => {
  return (
    <View style={styles.container}>
      <Text style={[styles.text, style]} numberOfLines={numberOfLines}>
        {children}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {},
  text: {
    color: AppColors.headerText,
    fontSize: s(18),
    fontFamily: "Poppins-Bold",
  },
});

export default AppheaderText;
