import React, { FC, useMemo } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { s, vs } from "react-native-size-matters";

type Props = {
  plantName?: string | null;
  onPick: (text: string) => void;
};

const SuggestionChips: FC<Props> = ({ plantName, onPick }) => {
  const name = plantName?.trim() || "this plant";

  const chips = useMemo(
    () => [
      `Common health problems of ${name}`,
      `How often should I water ${name}?`,
      `Best soil for ${name}`,
      `Sunlight needs of ${name}`,
      `Common pests of ${name}`,
      `Is ${name} toxic to pets or humans?`,
      `How to propagate ${name}`,
    ],
    [name],
  );

  return (
    <View style={styles.wrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {chips.map((c) => (
          <TouchableOpacity
            key={c}
            style={styles.chip}
            activeOpacity={0.85}
            onPress={() => onPick(c)}
          >
            <Text style={styles.chipText} numberOfLines={1}>
              {c}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
};

export default SuggestionChips;

const styles = StyleSheet.create({
  wrap: { paddingTop: vs(6), paddingBottom: vs(6) },
  row: { paddingHorizontal: s(12), gap: s(8) },
  chip: {
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#E4E4E4",
    paddingHorizontal: s(12),
    paddingVertical: vs(8),
    borderRadius: 999,
    elevation: 1,
  },
  chipText: {
    fontSize: s(12),
    color: "#1F2D23",
    fontWeight: "800",
    maxWidth: s(240),
  },
});
