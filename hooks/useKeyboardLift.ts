import { useEffect, useState } from "react";
import { Dimensions, Keyboard, Platform } from "react-native";
import {
  Easing,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

export function useKeyboardLift() {
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const keyboardLift = useSharedValue(0);

  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, (event) => {
      const screenH = Dimensions.get("screen").height;
      const screenY = event.endCoordinates.screenY;
      const lift =
        typeof screenY === "number" && screenY > 0
          ? Math.max(0, screenH - screenY)
          : event.endCoordinates.height;
      setKeyboardHeight(lift);
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    keyboardLift.value = withTiming(keyboardHeight, {
      duration: 200,
      easing: Easing.out(Easing.cubic),
    });
  }, [keyboardHeight, keyboardLift]);

  return {
    keyboardHeight,
    isKeyboardVisible: keyboardHeight > 0,
    keyboardLift,
  };
}
