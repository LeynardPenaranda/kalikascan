import React, { FC, useMemo } from "react";
import { StyleProp, ViewStyle } from "react-native";
import { Image } from "expo-image";
import { DEFAULT_AVATAR } from "../../constants/defaultAvatar";

type Props = {
  uri?: string | null;
  size?: number;
  style?: StyleProp<ViewStyle>;
  borderColor?: string;
};

const Avatar: FC<Props> = ({
  uri,
  size = 48,
  style,
  borderColor = "#C8E6C9",
}) => {
  // cache bust only for UI rendering
  const finalUri = useMemo(() => {
    const base = uri || DEFAULT_AVATAR;
    return `${base}${base.includes("?") ? "&" : "?"}v=${Date.now()}`;
  }, [uri]);

  return (
    <Image
      source={{ uri: finalUri }}
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 1,
          borderColor,
        },
        style as any,
      ]}
      contentFit="cover"
      cachePolicy="none" // helps reduce stale images
    />
  );
};

export default Avatar;
