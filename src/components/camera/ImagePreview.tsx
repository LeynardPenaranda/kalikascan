import { Fontisto } from "@expo/vector-icons";
import { CameraCapturedPicture } from "expo-camera";
import { FC } from "react";
import { StyleSheet, View, Text, Image, TouchableOpacity } from "react-native";

interface Props {
  photo: CameraCapturedPicture;
  handleRetake?: () => void;
}

const ImagePreview: FC<Props> = ({ photo, handleRetake }) => {
  return (
    <View style={styles.container}>
      <View style={styles.imageContainer}>
        <Image
          style={styles.image}
          source={{ uri: "data:image/jpg;base64" + photo.base64 }}
        />
      </View>
      <View style={styles.btnContainer}>
        <TouchableOpacity>
          <Fontisto name="trash" size={36} color="black" />
        </TouchableOpacity>
      </View>
      <Text>ImagePreview</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: "100%",
    height: "100%",
    position: "absolute",
    top: 0,
    backgroundColor: "white",
    alignItems: "center",
    justifyContent: "center",
  },
  image: {
    width: "100%",
    height: "100%",
    borderRadius: 15,
  },
  imageContainer: {
    borderRadius: 15,
    padding: 1,
    width: "95%",
    backgroundColor: "darkgray",
    alignItems: "center",
    justifyContent: "center",
  },
  btnContainer: {
    marginTop: 15,
    justifyContent: "center",
    width: "100%",
  },
});

export default ImagePreview;
