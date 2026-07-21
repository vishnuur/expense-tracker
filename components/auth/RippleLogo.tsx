import { useEffect } from "react";
import { Image, Text, View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { AUTH_COLORS } from "../../constants/authTheme";

const RIPPLE_SIZE = 108;

// One expanding-and-fading ring — three of these staggered on a loop give
// the water-ripple/sonar-ping effect behind the logo.
function RippleRing({ delay }: { delay: number }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(
      delay,
      withRepeat(
        withTiming(1, { duration: 2400, easing: Easing.out(Easing.ease) }),
        -1,
        false
      )
    );
  }, [delay, progress]);

  const style = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.15, 1], [0, 0.55, 0]),
    transform: [{ scale: interpolate(progress.value, [0, 1], [1, 1.9]) }],
  }));

  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          width: RIPPLE_SIZE,
          height: RIPPLE_SIZE,
          borderRadius: RIPPLE_SIZE / 2,
          borderWidth: 2,
          borderColor: "#2ED59E",
        },
        style,
      ]}
    />
  );
}

// Shared logo + ripple + heading block for the login and signup screens.
export default function RippleLogo({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <>
      <View
        style={{
          alignItems: "center",
          justifyContent: "center",
          marginBottom: 28,
          height: 160,
        }}
      >
        <RippleRing delay={0} />
        <RippleRing delay={800} />
        <RippleRing delay={1600} />
        <Image
          source={require("../../assets/images/app-icon.png")}
          style={{ width: RIPPLE_SIZE, height: RIPPLE_SIZE, borderRadius: 24 }}
          resizeMode="contain"
        />
      </View>

      <Text
        style={{
          fontSize: 28,
          fontWeight: "800",
          color: AUTH_COLORS.text,
          textAlign: "center",
        }}
      >
        {title}
      </Text>
      <Text
        style={{
          fontSize: 15,
          color: AUTH_COLORS.subtext,
          textAlign: "center",
          marginTop: 8,
          marginBottom: 32,
        }}
      >
        {subtitle}
      </Text>
    </>
  );
}
