import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Stop,
  Text as SvgText,
} from "react-native-svg";

const BACKGROUND = "rgba(20, 29, 52, 0.92)"; // #141d34 with opacity
const COIN_SIZE = 64;
const DROP_HEIGHT = 130;

export default function CoinDropLoader() {
  const translateY = useSharedValue(-DROP_HEIGHT);

  useEffect(() => {
    translateY.value = withRepeat(
      withSequence(
        withTiming(-DROP_HEIGHT, { duration: 0 }),
        withTiming(0, { duration: 520, easing: Easing.in(Easing.quad) }),
        withTiming(-38, { duration: 230, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 230, easing: Easing.in(Easing.quad) }),
        withTiming(-15, { duration: 160, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 160, easing: Easing.in(Easing.quad) }),
        withTiming(0, { duration: 500 })
      ),
      -1
    );
  }, [translateY]);

  const coinStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const shadowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateY.value, [-DROP_HEIGHT, 0], [0.1, 0.35]),
    transform: [
      { scaleX: interpolate(translateY.value, [-DROP_HEIGHT, 0], [0.5, 1]) },
    ],
  }));

  return (
    <View style={styles.container}>
      <View style={styles.stage}>
        <Animated.View style={[styles.shadow, shadowStyle]} />
        <Animated.View style={coinStyle}>
          <Svg width={COIN_SIZE} height={COIN_SIZE} viewBox="0 0 64 64">
            <Defs>
              <LinearGradient id="coin" x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor="#FFE39A" />
                <Stop offset="100%" stopColor="#E8A317" />
              </LinearGradient>
            </Defs>
            <Circle
              cx={32}
              cy={32}
              r={30}
              fill="url(#coin)"
              stroke="#C9860C"
              strokeWidth={2}
            />
            <SvgText
              x={32}
              y={42}
              fontSize={30}
              fontWeight="700"
              fill="#141d34"
              textAnchor="middle"
            >
              ₹
            </SvgText>
          </Svg>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BACKGROUND,
    justifyContent: "center",
    alignItems: "center",
  },
  stage: {
    width: COIN_SIZE,
    height: DROP_HEIGHT + COIN_SIZE,
    justifyContent: "flex-end",
    alignItems: "center",
  },
  shadow: {
    position: "absolute",
    bottom: 6,
    width: COIN_SIZE * 0.75,
    height: 10,
    borderRadius: 6,
    backgroundColor: "#000",
  },
});
