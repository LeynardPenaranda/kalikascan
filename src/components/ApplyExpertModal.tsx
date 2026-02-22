import React, { useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { s, vs } from "react-native-size-matters";

export type ExpertApplicationForm = {
  phoneNumber: string;
  profession: string;
  specialization: string;
  yearsExperience: string; // keep string for input
  organization: string;
  location: string;
  credentialsLink: string;
  note: string;
};

type Props = {
  visible: boolean;
  onClose: () => void;

  displayName: string;
  email: string;

  loading?: boolean;
  onSubmit: (form: ExpertApplicationForm) => void;

  // optional: prefill / reset control
  initialForm?: Partial<ExpertApplicationForm>;
};

const DEFAULT_FORM: ExpertApplicationForm = {
  phoneNumber: "",
  profession: "",
  specialization: "",
  yearsExperience: "",
  organization: "",
  location: "",
  credentialsLink: "",
  note: "",
};

export default function ApplyExpertModal({
  visible,
  onClose,
  displayName,
  email,
  loading = false,
  onSubmit,
  initialForm,
}: Props) {
  const init = useMemo(() => {
    return { ...DEFAULT_FORM, ...(initialForm ?? {}) };
  }, [initialForm]);

  const [form, setForm] = useState<ExpertApplicationForm>(init);

  // Reset form whenever modal opens
  React.useEffect(() => {
    if (visible) setForm(init);
  }, [visible, init]);

  const set = (k: keyof ExpertApplicationForm, v: string) => {
    setForm((prev) => ({ ...prev, [k]: v }));
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      {/* ✅ Keyboard safe: only scroll view content moves, modal stays centered */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "position" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
      >
        <Pressable
          style={styles.backdrop}
          onPress={loading ? undefined : onClose}
        >
          <Pressable style={styles.card} onPress={() => {}}>
            <View style={styles.header}>
              <Text style={styles.headerTitle}>Apply as Expert</Text>
              <TouchableOpacity onPress={onClose} disabled={loading}>
                <Ionicons name="close" size={22} color="black" />
              </TouchableOpacity>
            </View>

            <Text style={styles.sub}>
              Please provide details so admins can verify you.
            </Text>

            <ScrollView
              style={{ maxHeight: vs(520) }}
              contentContainerStyle={{ paddingBottom: vs(220) }} // ✅ extra space for keyboard
              showsVerticalScrollIndicator={true}
              keyboardShouldPersistTaps="handled"
            >
              {/* Auto-filled (read-only) */}
              <Text style={styles.label}>Name</Text>
              <TextInput
                value={displayName}
                editable={false}
                style={[styles.input, styles.readOnly]}
              />

              <Text style={styles.label}>Email</Text>
              <TextInput
                value={email}
                editable={false}
                style={[styles.input, styles.readOnly]}
              />

              {/* Required */}
              <Text style={styles.label}>Phone number (Philippines)</Text>
              <TextInput
                value={form.phoneNumber}
                onChangeText={(v) => set("phoneNumber", v)}
                placeholder="09XXXXXXXXX or +639XXXXXXXXX"
                keyboardType="phone-pad"
                style={styles.input}
                editable={!loading}
              />

              <Text style={styles.label}>Profession / Title</Text>
              <TextInput
                value={form.profession}
                onChangeText={(v) => set("profession", v)}
                placeholder="e.g., Forester, Biologist, Agriculturist"
                style={styles.input}
                editable={!loading}
              />

              <Text style={styles.label}>Specialization</Text>
              <TextInput
                value={form.specialization}
                onChangeText={(v) => set("specialization", v)}
                placeholder="e.g., Tree identification, Mangroves, Medicinal plants"
                style={styles.input}
                editable={!loading}
              />

              <Text style={styles.label}>Years of experience</Text>
              <TextInput
                value={form.yearsExperience}
                onChangeText={(v) => set("yearsExperience", v)}
                placeholder="e.g., 3"
                keyboardType="number-pad"
                style={styles.input}
                editable={!loading}
              />

              {/* Optional but useful */}
              <Text style={styles.label}>Organization (optional)</Text>
              <TextInput
                value={form.organization}
                onChangeText={(v) => set("organization", v)}
                placeholder="e.g., DENR / University / Company"
                style={styles.input}
                editable={!loading}
              />

              <Text style={styles.label}>Location (optional)</Text>
              <TextInput
                value={form.location}
                onChangeText={(v) => set("location", v)}
                placeholder="City / Province"
                style={styles.input}
                editable={!loading}
              />

              <Text style={styles.label}>Credentials link (optional)</Text>
              <TextInput
                value={form.credentialsLink}
                onChangeText={(v) => set("credentialsLink", v)}
                placeholder="Google Drive / LinkedIn / Portfolio"
                autoCapitalize="none"
                style={styles.input}
                editable={!loading}
              />

              <Text style={styles.label}>Short note (optional)</Text>
              <TextInput
                value={form.note}
                onChangeText={(v) => set("note", v)}
                placeholder="Why do you want to be an Expert?"
                style={[
                  styles.input,
                  { minHeight: vs(90), textAlignVertical: "top" } as any,
                ]}
                multiline
                editable={!loading}
              />

              <TouchableOpacity
                onPress={() => onSubmit(form)}
                disabled={loading}
                style={[styles.submitBtn, loading && { opacity: 0.6 }]}
              >
                {loading ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <>
                    <Ionicons
                      name="paper-plane-outline"
                      size={18}
                      color="white"
                    />
                    <Text style={styles.submitText}>Submit request</Text>
                  </>
                )}
              </TouchableOpacity>

              <Text style={[styles.sub, { marginTop: s(10) }]}>
                After submitting: Please wait until admin verify you and admin
                may contact you to verify you.
              </Text>
            </ScrollView>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "center",
    padding: s(16),
  },
  card: {
    backgroundColor: "white",
    borderRadius: s(16),
    padding: s(14),
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerTitle: { fontFamily: "Poppins-Bold", fontSize: 16 },
  sub: { opacity: 0.6, fontSize: s(14), marginTop: s(6) },

  label: { marginTop: s(10), opacity: 0.7, fontSize: s(13) },
  input: {
    marginTop: s(6),
    borderWidth: 1,
    borderColor: "#eee",
    borderRadius: s(12),
    paddingHorizontal: s(12),
    paddingVertical: s(10),
    fontFamily: "Poppins-Regular",
  },
  readOnly: { backgroundColor: "#F7F7F7" },

  submitBtn: {
    marginTop: s(12),
    height: vs(44),
    borderRadius: s(12),
    backgroundColor: "#1DA1F2",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: s(8),
  },
  submitText: { color: "white", fontFamily: "Poppins-Bold" },
});
