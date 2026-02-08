import React, { FC } from "react";
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSelector } from "react-redux";
import type { RootState } from "../../store/store";
import { Ionicons } from "@expo/vector-icons";
import { s, vs } from "react-native-size-matters";
import ResultImageCarousel from "./ResultImageCarousel";
import { AppColors } from "../../styles/colors";
import AppheaderText from "../ui/AppheaderText";
import AppText from "../ui/AppText";
import ImageMapCarousel from "../../screens/map/ImageMapCarousel";
import Dropdown from "./Dropdown";
import SynonymsSection from "./SynonymsSection";

const ResultScreen: FC = () => {
  const navigation = useNavigation<any>();

  // ✅ Correct: slice key + new shape
  const lastScan = useSelector((s: RootState) => s.scanImagesSlice.lastScan);
  const Plantsummary = lastScan?.summary;
  const PlantDescription = Plantsummary?.topSuggestion;

  const goHomeAndReset = () => {
    navigation.reset({
      index: 0,
      routes: [{ name: "SecuredMainBottomTabs" }],
    });
  };

  if (!Plantsummary) {
    return (
      <View style={styles.container}>
        <View style={{}}>
          <Text style={{}}>No scan result found</Text>
          <Text style={{}}>
            It looks like there is no saved scan in Redux yet.
          </Text>
        </View>

        <TouchableOpacity style={{}} onPress={goHomeAndReset}>
          <Text style={{}}>Back to Home</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* NAV */}
        <View style={styles.closeBtnContainer}>
          <TouchableOpacity style={styles.closeBtn} onPress={goHomeAndReset}>
            <Ionicons name="close" size={23} color="white" />
          </TouchableOpacity>
        </View>

        {/* CLOUDINARY URLS */}
        <View style={{ width: "100%" }}>
          <ResultImageCarousel images={Plantsummary?.imageUrls ?? []} />
        </View>

        {/* Details about the Plant */}
        <View>
          {/* Scientic Name */}
          <AppheaderText style={{ textAlign: "center", fontSize: s(35) }}>
            {PlantDescription?.name}
          </AppheaderText>

          {/* Common Names */}
          <View>
            <AppText style={{ fontFamily: "Poppins-Bold", marginLeft: s(10) }}>
              Common Names
            </AppText>
            <View
              style={{
                backgroundColor: AppColors.BG,
                padding: 12,
                borderRadius: 12,
                flexDirection: "row",
                flexWrap: "wrap",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              {PlantDescription?.common_names.map((name, index) => (
                <View
                  key={index}
                  style={{
                    width: "48%",
                    backgroundColor: "#2E7D32",
                    paddingVertical: 8,
                    paddingHorizontal: 10,
                    borderRadius: 999,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <AppText style={{ color: "white", textAlign: "center" }}>
                    {name}
                  </AppText>
                </View>
              ))}
            </View>
          </View>
          {/* Plant Description ABOUT */}
          <View>
            <AppText
              style={{
                fontFamily: "Poppins-Bold",
                marginLeft: s(10),
                marginTop: s(15),
                fontSize: s(18),
              }}
            >
              About
            </AppText>
            <View style={{ paddingHorizontal: s(5) }}>
              <View
                style={{
                  backgroundColor: "#c4c1c15d",
                  paddingHorizontal: s(5),
                  borderRadius: vs(10),
                }}
              >
                <AppText style={{ textAlign: "justify" }}>
                  {PlantDescription?.description}
                </AppText>
              </View>
            </View>
          </View>

          {/* Similar Images */}
          <View>
            <AppText
              style={{
                fontFamily: "Poppins-Bold",
                marginLeft: s(10),
                marginTop: s(15),
                fontSize: s(18),
              }}
            >
              Similar Images
            </AppText>
            <ImageMapCarousel
              images={
                PlantDescription?.similar_images?.map((img) => img.url) || []
              }
            />
          </View>

          {/* Common Uses */}
          <View>
            <AppText
              style={{
                fontFamily: "Poppins-Bold",
                marginLeft: s(10),
                marginTop: s(15),
                fontSize: s(18),
              }}
            >
              Common Uses
            </AppText>
            <View style={{ paddingHorizontal: s(5) }}>
              <View
                style={{
                  backgroundColor: "#c4c1c15d",
                  paddingHorizontal: s(5),
                  borderRadius: vs(10),
                }}
              >
                <AppText style={{ textAlign: "justify" }}>
                  {PlantDescription?.common_uses ?? "N/A"}
                </AppText>
              </View>
            </View>
          </View>

          {/* Taxonomy */}
          <View>
            <AppText
              style={{
                fontFamily: "Poppins-Bold",
                marginLeft: s(10),
                marginTop: s(15),
                fontSize: s(18),
              }}
            >
              Taxonomy
            </AppText>
            <View
              style={{
                backgroundColor: "#E5E5E5",
                margin: s(10),
                padding: s(12),
                borderRadius: 12,
              }}
            >
              {Object.entries(PlantDescription?.taxonomy || {}).map(
                ([key, value]) => (
                  <View
                    key={key} // ✅ better than index
                    style={{
                      flexDirection: "row",
                      alignItems: "flex-start",
                      marginBottom: 8,
                    }}
                  >
                    {/* bullet (fixed width) */}
                    <AppText
                      style={{
                        width: 16,
                        color: "#2E7D32",
                        fontSize: 18,
                        lineHeight: 20,
                      }}
                    >
                      •
                    </AppText>

                    {/* key (fixed width) */}
                    <AppText
                      style={{
                        width: 90, // ✅ adjust if you want more space
                        fontFamily: "Poppins-Bold",
                        color: "#333",
                      }}
                    >
                      {key.charAt(0).toUpperCase() + key.slice(1)}:
                    </AppText>

                    {/* value (takes remaining space) */}
                    <AppText
                      style={{
                        flex: 1,
                        color: "#333",
                      }}
                    >
                      {String(value)}
                    </AppText>
                  </View>
                ),
              )}
            </View>
          </View>

          {/* DropDowns */}
          <View style={{ alignItems: "center" }}>
            <Dropdown
              header="Toxicity"
              description={PlantDescription?.toxicity ?? "N/A"}
            />
            <Dropdown
              header="Best Light Condition"
              description={PlantDescription?.best_light_condition ?? "N/A"}
            />
            <Dropdown
              header="Best Soil Type"
              description={PlantDescription?.best_soil_type ?? "N/A"}
            />
            <Dropdown
              header="Best watering"
              description={PlantDescription?.best_watering ?? "N/A"}
            />
          </View>

          <View style={{ marginTop: s(10), alignItems: "center" }}>
            <SynonymsSection synonyms={PlantDescription?.synonyms} />
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

export default ResultScreen;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.BG },
  scrollContent: { paddingBottom: 240 },

  closeBtnContainer: {
    position: "absolute",
    top: s(10),
    right: 0,
    zIndex: 1,
  },
  closeBtn: {
    width: s(40),
    height: vs(35),
    borderRadius: vs(15),
    backgroundColor: "#0000004d",
    alignItems: "center",
    justifyContent: "center",
    marginRight: s(10),
  },
});
