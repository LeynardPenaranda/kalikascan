import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  FlatList,
  StyleSheet,
  View,
  Easing,
} from "react-native";
import LottieView from "lottie-react-native";

const { height, width } = Dimensions.get("window");
const ITEM_HEIGHT = height * 0.45;
const ITEM_WIDTH = width * 0.8;
const AUTO_SCROLL_INTERVAL = 3000;
const SCROLL_DURATION = 1000;
const TOP_OFFSET = height * 0.12; // 🔥 moves image upward

interface AutoImageScrollerProps {
  images: string[];
}

export default function AutoImageScroller({ images }: AutoImageScrollerProps) {
  const scrollY = useRef(new Animated.Value(0)).current;
  const listRef = useRef<FlatList>(null);
  const indexRef = useRef(0);
  const [activeIndex, setActiveIndex] = useState(0);

  // prevent crash if empty
  const safeImages = images?.length
    ? images
    : ["https://via.placeholder.com/400"];

  useEffect(() => {
    const listenerId = scrollY.addListener(({ value }) => {
      const currentIndex = Math.round(value / (ITEM_HEIGHT + 20));
      setActiveIndex(currentIndex);
    });

    const timer = setInterval(() => {
      indexRef.current = (indexRef.current + 1) % safeImages.length;

      Animated.timing(scrollY, {
        toValue: indexRef.current * (ITEM_HEIGHT + 20),
        duration: SCROLL_DURATION,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }).start();

      listRef.current?.scrollToOffset({
        offset: indexRef.current * (ITEM_HEIGHT + 20),
        animated: false,
      });
    }, AUTO_SCROLL_INTERVAL);

    return () => {
      clearInterval(timer);
      scrollY.removeListener(listenerId);
    };
  }, [safeImages]);

  return (
    <View style={{ height: "100%", width: "100%" }}>
      <Animated.FlatList
        ref={listRef}
        data={safeImages}
        keyExtractor={(_, index) => index.toString()}
        showsVerticalScrollIndicator={false}
        scrollEnabled={false}
        contentContainerStyle={{
          paddingTop: (height - ITEM_HEIGHT) / 2 - TOP_OFFSET,
          paddingBottom: (height - ITEM_HEIGHT) / 2 + TOP_OFFSET,
        }}
        snapToInterval={ITEM_HEIGHT + 20}
        decelerationRate="fast"
        bounces={false}
        renderItem={({ item, index }) => {
          const scale = scrollY.interpolate({
            inputRange: [
              (index - 1) * (ITEM_HEIGHT + 20),
              index * (ITEM_HEIGHT + 20),
              (index + 1) * (ITEM_HEIGHT + 20),
            ],
            outputRange: [0.9, 1, 0.9],
            extrapolate: "clamp",
          });

          const opacity = scrollY.interpolate({
            inputRange: [
              (index - 1) * (ITEM_HEIGHT + 20),
              index * (ITEM_HEIGHT + 20),
              (index + 1) * (ITEM_HEIGHT + 20),
            ],
            outputRange: [0.5, 1, 0.5],
            extrapolate: "clamp",
          });

          return (
            <Animated.View style={[styles.card, { opacity }]}>
              <View style={styles.cardContent}>
                {/* Image */}
                <Animated.Image
                  source={{ uri: item }}
                  style={[styles.image, { transform: [{ scale }] }]}
                  resizeMode="cover"
                />

                {/* Scanner Overlay */}
                {activeIndex === index && (
                  <View style={styles.lottieContainer}>
                    <LottieView
                      autoPlay
                      loop
                      resizeMode="cover"
                      style={styles.lottie}
                      source={require("../../assets/scanner2.json")}
                    />
                  </View>
                )}
              </View>
            </Animated.View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  cardContent: {
    flex: 1,
    borderRadius: 16,
    position: "relative",
    overflow: "hidden",
  },

  card: {
    height: ITEM_HEIGHT,
    width: ITEM_WIDTH,
    alignSelf: "center",
    borderRadius: 16,
    marginVertical: 10,
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },

  image: {
    width: "100%",
    height: "100%",
    borderRadius: 16,
  },

  /* Scanner overlay */
  lottieContainer: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "rgba(0,0,0,0.15)",
  },

  lottie: {
    width: "100%",
    height: "100%",
  },
});
