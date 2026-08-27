import { useAppTheme } from "@/contexts/AppThemeContext";
import { useRef, useState } from "react";
import { PanResponder, Text, View } from "react-native";

const THUMB_SIZE = 22;
const TRACK_HEIGHT = 4;

const clamp = (val, lo, hi) => Math.max(lo, Math.min(hi, val));

// Dual-thumb range slider for the amount filter. Built on plain PanResponder
// instead of a native slider library — this app's whole native build chain
// is fragile enough (see JDK/CMake issues) that avoiding a new native
// dependency here is worth the extra bit of manual gesture math.
export default function AmountRangeSlider({
  min,
  max,
  value,
  onChange,
  step = 50,
  formatLabel = (v) => `₹${v}`,
}) {
  const { colors } = useAppTheme();
  const [trackWidth, setTrackWidth] = useState(0);

  // PanResponders are created once, so anything they read must live in a
  // ref rather than a plain closure variable to avoid going stale.
  const trackWidthRef = useRef(0);
  const minValRef = useRef(value.min);
  const maxValRef = useRef(value.max);
  const onChangeRef = useRef(onChange);
  const dragStartRef = useRef({ min: 0, max: 0 });

  trackWidthRef.current = trackWidth;
  minValRef.current = value.min;
  maxValRef.current = value.max;
  onChangeRef.current = onChange;

  const valueToX = (v, width) => {
    if (width <= 0) return 0;
    return ((clamp(v, min, max) - min) / (max - min)) * width;
  };

  const xToValue = (x, width) => {
    if (width <= 0) return min;
    const ratio = clamp(x, 0, width) / width;
    const raw = min + ratio * (max - min);
    return clamp(Math.round(raw / step) * step, min, max);
  };

  const minPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        dragStartRef.current.min = valueToX(minValRef.current, trackWidthRef.current);
      },
      onPanResponderMove: (_, gesture) => {
        const width = trackWidthRef.current;
        const newX = clamp(dragStartRef.current.min + gesture.dx, 0, width);
        const newVal = Math.min(xToValue(newX, width), maxValRef.current);
        if (newVal !== minValRef.current) {
          onChangeRef.current({ min: newVal, max: maxValRef.current });
        }
      },
    })
  ).current;

  const maxPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        dragStartRef.current.max = valueToX(maxValRef.current, trackWidthRef.current);
      },
      onPanResponderMove: (_, gesture) => {
        const width = trackWidthRef.current;
        const newX = clamp(dragStartRef.current.max + gesture.dx, 0, width);
        const newVal = Math.max(xToValue(newX, width), minValRef.current);
        if (newVal !== maxValRef.current) {
          onChangeRef.current({ min: minValRef.current, max: newVal });
        }
      },
    })
  ).current;

  const minX = valueToX(value.min, trackWidth);
  const maxX = valueToX(value.max, trackWidth);

  return (
    <View>
      <View
        onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
        style={{
          height: THUMB_SIZE,
          justifyContent: "center",
          marginHorizontal: THUMB_SIZE / 2,
        }}
      >
        {/* Base track */}
        <View
          style={{
            position: "absolute",
            left: -THUMB_SIZE / 2,
            right: -THUMB_SIZE / 2,
            height: TRACK_HEIGHT,
            borderRadius: TRACK_HEIGHT / 2,
            backgroundColor: colors.border,
          }}
        />
        {/* Selected range */}
        <View
          style={{
            position: "absolute",
            left: minX - THUMB_SIZE / 2,
            width: Math.max(0, maxX - minX) + THUMB_SIZE,
            height: TRACK_HEIGHT,
            borderRadius: TRACK_HEIGHT / 2,
            backgroundColor: colors.success,
          }}
        />
        {/* Min thumb */}
        <View
          {...minPan.panHandlers}
          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
          style={{
            position: "absolute",
            left: minX - THUMB_SIZE / 2,
            width: THUMB_SIZE,
            height: THUMB_SIZE,
            borderRadius: THUMB_SIZE / 2,
            backgroundColor: colors.success,
            borderWidth: 2,
            borderColor: colors.card,
            shadowColor: "#000",
            shadowOpacity: 0.2,
            shadowRadius: 3,
            elevation: 3,
          }}
        />
        {/* Max thumb */}
        <View
          {...maxPan.panHandlers}
          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
          style={{
            position: "absolute",
            left: maxX - THUMB_SIZE / 2,
            width: THUMB_SIZE,
            height: THUMB_SIZE,
            borderRadius: THUMB_SIZE / 2,
            backgroundColor: colors.success,
            borderWidth: 2,
            borderColor: colors.card,
            shadowColor: "#000",
            shadowOpacity: 0.2,
            shadowRadius: 3,
            elevation: 3,
          }}
        />
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 8 }}>
        <Text style={{ color: colors.subtext, fontSize: 12 }}>{formatLabel(min)}</Text>
        <Text style={{ color: colors.subtext, fontSize: 12 }}>
          {value.max >= max ? `${formatLabel(max)}+` : formatLabel(max)}
        </Text>
      </View>
    </View>
  );
}
