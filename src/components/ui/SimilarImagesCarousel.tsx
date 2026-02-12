import React, { FC, useMemo, useRef, useState } from "react";
import {
  StyleSheet,
  View,
  FlatList,
  Image,
  Dimensions,
  ListRenderItem,
  NativeSyntheticEvent,
  NativeScrollEvent,
  TouchableOpacity,
  Text,
} from "react-native";
import { s, vs } from "react-native-size-matters";
import Modal from "react-native-modal";
import ImageViewer from "react-native-image-zoom-viewer";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppColors } from "../../styles/colors";

export type SimilarImageItem = {
  url: string;
  similarity?: number | null; // 0..1 from plant.id
  citation?: string;
  license_name?: string;
};

type Props = {
  items: SimilarImageItem[];
  imageHeight?: number; // default vs(200)
};

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

const getSimilarityBadge = (sim?: number | null) => {
  if (typeof sim !== "number") return null;

  const v = clamp01(sim);
  const percent = Math.round(v * 100);

  // thresholds (adjust if you want)
  if (v >= 0.75)
    return {
      percent,
      label: "High",
      color: "#2E7D32",
      bg: "#E8F5E9",
      border: "#C8E6C9",
    };

  if (v >= 0.55)
    return {
      percent,
      label: "Medium",
      color: "#F9A825",
      bg: "#FFF8E1",
      border: "#FFECB3",
    };

  return {
    percent,
    label: "Low ",
    color: "#C62828",
    bg: "#FFEBEE",
    border: "#FFCDD2",
  };
};

const SimilarImagesCarousel: FC<Props> = ({ items, imageHeight }) => {
  const flatlistRef = useRef<FlatList<SimilarImageItem>>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [containerWidth, setContainerWidth] = useState(
    Dimensions.get("window").width,
  );

  // Modal state
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [modalIndex, setModalIndex] = useState(0);

  const safeItems = useMemo(
    () =>
      Array.isArray(items)
        ? items.filter((x) => typeof x?.url === "string" && x.url.length > 0)
        : [],
    [items],
  );

  const height = typeof imageHeight === "number" ? imageHeight : vs(200);

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const scrollPosition = event.nativeEvent.contentOffset.x;
    const index = Math.round(scrollPosition / containerWidth);
    setActiveIndex(index);
  };

  const renderItem: ListRenderItem<SimilarImageItem> = ({ item, index }) => {
    const badge = getSimilarityBadge(item.similarity);

    return (
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => {
          setModalIndex(index);
          setIsModalVisible(true);
        }}
      >
        <View style={{ width: containerWidth }}>
          <Image
            source={{ uri: item.url }}
            style={{ height, width: containerWidth }}
            resizeMode="cover"
          />

          {/* ✅ Similarity badge */}
          {badge && (
            <View
              style={[
                styles.badge,
                { backgroundColor: badge.bg, borderColor: badge.border },
              ]}
            >
              <Text style={[styles.badgePercent, { color: badge.color }]}>
                {badge.percent}%
              </Text>
              <View style={styles.badgeDivider} />
              <Text style={[styles.badgeLabel, { color: badge.color }]}>
                {badge.label}
              </Text>
            </View>
          )}

          {/* optional attribution */}
          {(item.citation || item.license_name) && (
            <View style={styles.metaPill}>
              <Text numberOfLines={1} style={styles.metaText}>
                {item.citation ? item.citation : ""}
                {item.citation && item.license_name ? " • " : ""}
                {item.license_name ? item.license_name : ""}
              </Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const renderDotIndicators = () =>
    safeItems.map((_, index) => (
      <View
        key={index}
        style={{
          backgroundColor: activeIndex === index ? AppColors.button : "gray",
          height: s(6),
          width: s(6),
          borderRadius: s(3),
          marginHorizontal: s(5),
        }}
      />
    ));

  if (safeItems.length === 0) {
    return (
      <View style={styles.emptyBox}>
        <Text style={styles.emptyText}>No similar images available.</Text>
      </View>
    );
  }

  return (
    <View
      style={styles.container}
      onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
    >
      <FlatList
        ref={flatlistRef}
        data={safeItems}
        horizontal
        keyExtractor={(item, index) => `${item.url}-${index}`}
        renderItem={renderItem}
        pagingEnabled
        onScroll={handleScroll}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
      />

      <View style={styles.dotsRow}>{renderDotIndicators()}</View>

      {/* Modal for zoomable image */}
      <Modal
        isVisible={isModalVisible}
        onBackButtonPress={() => setIsModalVisible(false)}
        style={{ margin: 0, flex: 1 }}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: "white" }}>
          <ImageViewer
            imageUrls={safeItems.map((x) => ({ url: x.url }))}
            index={modalIndex}
            enableSwipeDown
            onSwipeDown={() => setIsModalVisible(false)}
            backgroundColor="#000000"
            renderIndicator={() => <></>}
            renderHeader={(currentIndex = 0) => (
              <TouchableOpacity
                onPress={() => setIsModalVisible(false)}
                style={styles.closeButton}
              >
                <Text style={styles.closeText}>
                  Close ({currentIndex + 1}/{safeItems.length})
                </Text>
              </TouchableOpacity>
            )}
            saveToLocalByLongPress={false}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { width: "100%" },

  dotsRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: s(10),
  },

  // ✅ Similarity badge
  badge: {
    position: "absolute",
    top: s(10),
    left: s(10),
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: s(10),
    paddingVertical: vs(5),
    borderRadius: 999,
    borderWidth: 1,
  },
  badgePercent: {
    fontFamily: "Poppins-Bold",
    fontSize: s(12),
  },
  badgeDivider: {
    width: 1,
    height: vs(12),
    backgroundColor: "#00000022",
  },
  badgeLabel: {
    fontFamily: "Poppins-Bold",
    fontSize: s(11),
  },

  // optional citation/license pill
  metaPill: {
    position: "absolute",
    bottom: s(10),
    left: s(10),
    right: s(10),
    backgroundColor: "#00000066",
    paddingHorizontal: s(10),
    paddingVertical: vs(6),
    borderRadius: 999,
  },
  metaText: {
    color: "white",
    fontFamily: "Poppins-Medium",
    fontSize: s(11),
  },

  closeButton: {
    position: "absolute",
    top: s(10),
    right: s(20),
    paddingVertical: s(12),
    paddingHorizontal: s(20),
    backgroundColor: "#569033",
    borderRadius: s(10),
    zIndex: 1,
  },
  closeText: {
    color: "white",
    fontSize: s(16),
    fontWeight: "bold",
  },

  emptyBox: {
    marginHorizontal: s(10),
    paddingVertical: vs(14),
    paddingHorizontal: s(10),
    borderRadius: 12,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#eaeaea",
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    fontFamily: "Poppins-Regular",
    color: "#666",
    textAlign: "center",
  },
});

export default SimilarImagesCarousel;
