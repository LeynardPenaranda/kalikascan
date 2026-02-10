import { FC, useRef, useState, useMemo } from "react";
import {
  StyleSheet,
  View,
  FlatList,
  Dimensions,
  ListRenderItem,
  NativeSyntheticEvent,
  NativeScrollEvent,
  TouchableOpacity,
  Text,
} from "react-native";
import { s, vs } from "react-native-size-matters";
import { AppColors } from "../../styles/colors";
import Modal from "react-native-modal";
import ImageViewer from "react-native-image-zoom-viewer";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";

interface Props {
  images: string[];
}

const ResultImageCarousel: FC<Props> = ({ images }) => {
  const width = Dimensions.get("window").width;

  const flatlistRef = useRef<FlatList<string>>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  // Modal state
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [modalIndex, setModalIndex] = useState(0);

  const viewerImages = useMemo(() => images.map((url) => ({ url })), [images]);

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = event.nativeEvent.contentOffset.x;
    const index = Math.round(x / width);
    setActiveIndex(index);
  };

  const renderItem: ListRenderItem<string> = ({ item, index }) => (
    // ✅ IMPORTANT: item container MUST be width: screenWidth
    <View style={{ width }}>
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => {
          setModalIndex(index);
          setIsModalVisible(true);
        }}
        style={{ width }} // ✅ also force touchable width
      >
        <Image
          source={item ? { uri: item } : undefined}
          style={{ height: vs(400), width }}
          contentFit="cover"
          transition={250}
        />
      </TouchableOpacity>
    </View>
  );

  const renderDotIndicators = () =>
    images.map((_, index) => (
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

  return (
    <View style={styles.container}>
      <FlatList
        ref={flatlistRef}
        data={images}
        horizontal
        pagingEnabled
        snapToInterval={width} // ✅ consistent snap
        decelerationRate="fast" // ✅ consistent snap
        bounces={false}
        keyExtractor={(_, index) => String(index)}
        renderItem={renderItem}
        onScroll={handleScroll}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        // ✅ makes paging calculations stable
        getItemLayout={(_, index) => ({
          length: width,
          offset: width * index,
          index,
        })}
        // optional: improves performance
        removeClippedSubviews
        initialNumToRender={1}
        maxToRenderPerBatch={2}
        windowSize={3}
      />

      <View style={styles.dotsRow}>{renderDotIndicators()}</View>

      <Modal
        isVisible={isModalVisible}
        onBackButtonPress={() => setIsModalVisible(false)}
        style={{ margin: 0, flex: 1 }}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: "white" }}>
          <ImageViewer
            imageUrls={viewerImages}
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
                  Close ({currentIndex + 1}/{images.length})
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

export default ResultImageCarousel;

const styles = StyleSheet.create({
  container: {
    width: "100%",
  },
  dotsRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: s(10),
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
});
