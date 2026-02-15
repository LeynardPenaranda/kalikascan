import React, { FC } from "react";
import { View, Text, Pressable } from "react-native";

type Props = {
  title: string;
  actionText?: string;
  onPressAction?: () => void;
  styles: any;
};

const SectionHeader: FC<Props> = ({
  title,
  actionText,
  onPressAction,
  styles,
}) => {
  return (
    <View style={styles.sectionRow}>
      <Text style={styles.sectionTitle}>{title}</Text>

      {!!actionText && !!onPressAction && (
        <Pressable onPress={onPressAction} hitSlop={10}>
          <Text style={styles.sectionAction}>{actionText}</Text>
        </Pressable>
      )}
    </View>
  );
};

export default SectionHeader;
