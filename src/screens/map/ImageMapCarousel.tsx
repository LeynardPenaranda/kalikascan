import { FC, useRef, useState } from "react";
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
import { AppColors } from "../../styles/colors";
import Modal from "react-native-modal";
import ImageViewer from "react-native-image-zoom-viewer";
import { SafeAreaView } from "react-native-safe-area-context";

interface Props {
  images: string[];
}

const ImageMapCarousel: FC<Props> = ({ images }) => {
  const width = Dimensions.get("window").width;
  const flatlistRef = useRef<FlatList<string>>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [containerWidth, setContainerWidth] = useState(
    Dimensions.get("window").width,
  );

  // Modal state
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [modalIndex, setModalIndex] = useState(0);

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const scrollPosition = event.nativeEvent.contentOffset.x;
    const index = Math.round(scrollPosition / containerWidth);
    setActiveIndex(index);
  };

  // Render image with Touchable
  const renderItem: ListRenderItem<string> = ({ item, index }) => (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={() => {
        setModalIndex(index);
        setIsModalVisible(true);
      }}
    >
      <Image
        source={{ uri: item }}
        style={{ height: vs(200), width: containerWidth }}
        resizeMode="cover"
      />
    </TouchableOpacity>
  );

  // Dot indicators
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
    <View
      style={styles.container}
      onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
    >
      <FlatList
        ref={flatlistRef}
        data={images}
        horizontal
        keyExtractor={(item, index) => index.toString()}
        renderItem={renderItem}
        pagingEnabled
        onScroll={handleScroll}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
      />

      <View
        style={{
          flexDirection: "row",
          justifyContent: "center",
          marginTop: s(10),
        }}
      >
        {renderDotIndicators()}
      </View>

      {/* Modal for zoomable image */}
      <Modal
        isVisible={isModalVisible}
        onBackButtonPress={() => setIsModalVisible(false)}
        style={{ margin: 0, flex: 1 }}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: "white" }}>
          <ImageViewer
            imageUrls={images.map((url) => ({ url }))}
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

const styles = StyleSheet.create({
  container: {
    width: "100%",
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "#569033",
    justifyContent: "center",
    alignItems: "center",
  },
  closeButton: {
    position: "absolute",
    top: s(10), // not at very top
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

export default ImageMapCarousel;
