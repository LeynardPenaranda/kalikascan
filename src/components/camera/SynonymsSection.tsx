// SynonymsSection.tsx
import React, { FC, useMemo, useState, useCallback } from "react";
import {
  View,
  TouchableOpacity,
  StyleSheet,
  Modal,
  TextInput,
  FlatList,
  Pressable,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import AppText from "../ui/AppText";
import Dropdown from "./Dropdown"; // <-- your smooth Dropdown component

type SynonymsSectionProps = {
  synonyms: string[] | undefined;
  header?: string; // default: "Synonyms"
  previewCount?: number; // default: 5
};

const SynonymsSection: FC<SynonymsSectionProps> = ({
  synonyms = [],
  header = "Synonyms",
  previewCount = 5,
}) => {
  const [modalVisible, setModalVisible] = useState(false);
  const [query, setQuery] = useState("");
  const [copiedText, setCopiedText] = useState<string | null>(null);

  const total = synonyms?.length ?? 0;

  const preview = useMemo(
    () => (synonyms || []).slice(0, previewCount),
    [synonyms, previewCount],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return synonyms || [];
    return (synonyms || []).filter((s) => s.toLowerCase().includes(q));
  }, [synonyms, query]);

  const handleCopy = useCallback(async (text: string) => {
    await Clipboard.setStringAsync(text);
    setCopiedText(text);
    // little auto-hide feedback
    setTimeout(() => setCopiedText(null), 900);
  }, []);

  // Dropdown "description" content:
  const dropdownBody = (
    <View>
      {preview.length === 0 ? (
        <AppText style={styles.emptyText}>No synonyms available.</AppText>
      ) : (
        preview.map((name) => (
          <View key={name} style={styles.bulletRow}>
            <AppText style={styles.bullet}>•</AppText>
            <AppText style={styles.previewText}>{name}</AppText>
          </View>
        ))
      )}

      {total > previewCount && (
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setModalVisible(true)}
          style={styles.viewAllBtn}
        >
          <AppText style={styles.viewAllText}>
            View all synonyms ({total})
          </AppText>
          <Ionicons name="chevron-forward" size={16} color="#2E7D32" />
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <>
      <Dropdown
        header={`${header}${total ? ` (${total})` : ""}`}
        description={dropdownBody}
      />

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <Pressable
          style={styles.backdrop}
          onPress={() => setModalVisible(false)}
        />

        <View style={styles.sheet}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <AppText style={styles.modalTitle}>All Synonyms</AppText>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setModalVisible(false)}
              style={styles.closeBtn}
            >
              <Ionicons name="close" size={20} color="#222" />
            </TouchableOpacity>
          </View>

          {/* Search */}
          <View style={styles.searchRow}>
            <Ionicons name="search" size={18} color="#666" />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search synonym..."
              placeholderTextColor="#888"
              style={styles.searchInput}
              autoCorrect={false}
              autoCapitalize="none"
            />
            {query.length > 0 && (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setQuery("")}
                style={styles.clearBtn}
              >
                <Ionicons name="close-circle" size={18} color="#666" />
              </TouchableOpacity>
            )}
          </View>

          {/* Feedback */}
          {copiedText && (
            <View style={styles.toast}>
              <Ionicons name="checkmark-circle" size={16} color="#2E7D32" />
              <AppText style={styles.toastText}>Copied</AppText>
            </View>
          )}

          {/* List */}
          <FlatList
            data={filtered}
            keyExtractor={(item) => item}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: 20 }}
            renderItem={({ item }) => (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => handleCopy(item)}
                style={styles.row}
              >
                <View style={{ flex: 1 }}>
                  <AppText style={styles.rowText}>{item}</AppText>
                </View>
                <Ionicons name="copy-outline" size={18} color="#2E7D32" />
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              <View style={{ padding: 16 }}>
                <AppText style={styles.emptyText}>No matches found.</AppText>
              </View>
            }
          />
        </View>
      </Modal>
    </>
  );
};

export default SynonymsSection;

const styles = StyleSheet.create({
  // Dropdown preview
  bulletRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 6,
  },
  bullet: {
    width: 16,
    color: "#2E7D32",
    fontSize: 18,
    lineHeight: 20,
  },
  previewText: {
    flex: 1,
    color: "#333",
    fontStyle: "italic",
  },
  viewAllBtn: {
    marginTop: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: "rgba(46,125,50,0.10)",
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  viewAllText: {
    color: "#2E7D32",
    fontFamily: "Poppins-Bold",
  },
  emptyText: {
    color: "#666",
  },

  // Modal
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: "75%",
    backgroundColor: "white",
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingHorizontal: 14,
    paddingTop: 12,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 10,
  },
  modalTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 16,
    color: "#222",
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F2F2F2",
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#F2F2F2",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    color: "#222",
    padding: 0,
  },
  clearBtn: {
    padding: 4,
  },

  // Toast
  toast: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(46,125,50,0.10)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 10,
  },
  toastText: {
    color: "#2E7D32",
    fontFamily: "Poppins-Bold",
  },

  // List row
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: "#FAFAFA",
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.06)",
  },
  rowText: {
    color: "#222",
    fontStyle: "italic",
  },
});
