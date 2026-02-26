import { FC } from "react";
import { StyleSheet, View, Text, Image } from "react-native";
import { AppColors } from "../../styles/colors";
import AppheaderText from "../../components/ui/AppheaderText";
import { s, vs } from "react-native-size-matters";
import AppText from "../../components/ui/AppText";
import AppButton from "../../components/ui/AppButton";
import { NavigationProp, useNavigation } from "@react-navigation/native";
import { AuthStackParamList } from "../../types/navigation";
import PartnershipLogoRow from "../../components/ui/PartnershipLogoRow";

interface Props {}

const IntroScreen: FC<Props> = (props) => {
  const navigation = useNavigation<NavigationProp<AuthStackParamList>>();

  return (
    <View style={styles.container}>
      <View>
        <AppheaderText style={{ fontSize: s(32) }}>
          Discover nature with KalikaScan.
        </AppheaderText>
        <AppText style={{ paddingRight: s(55) }}>
          Scan trees and plants to learn their names and stories.
        </AppText>
      </View>
      <View style={styles.logoContainer}>
        <Image
          source={require("../../assets/images/kalikascan-logo.png")}
          resizeMode="contain"
          style={{ width: s(130), height: vs(130) }}
        />
      </View>
      <View>
        <AppText
          style={{
            alignSelf: "center",
            fontFamily: "Poppins-Bold",
            marginBottom: s(10),
          }}
        >
          In Partnership With
        </AppText>
        <PartnershipLogoRow />
      </View>
      <View style={styles.buttonContainer}>
        <AppButton
          title="Sign In"
          styleTitle={{ fontSize: s(18) }}
          onPress={() => navigation.navigate("SignInScreen")}
        />
        <AppButton
          title="Sign Up"
          style={{
            backgroundColor: AppColors.BG,
            borderWidth: 2,
            borderColor: AppColors.buttonBorder,
          }}
          styleTitle={{ color: AppColors.button, fontSize: s(18) }}
          onPress={() => navigation.navigate("SignUpScreen")}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.BG,
    paddingHorizontal: s(15),
    paddingTop: s(20),
    justifyContent: "space-between",
  },
  logoContainer: {
    width: "100%",
    alignItems: "center",
  },
  buttonContainer: {
    gap: s(10),
    paddingBottom: s(20),
    paddingHorizontal: s(15),
  },
  allLogoContainer: {
    flexDirection: "row",
    gap: s(5),
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
});

export default IntroScreen;
