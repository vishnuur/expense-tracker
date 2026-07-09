import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import {
  CATEGORY_COLOR_PRESETS,
  CATEGORY_ICON_CHOICES,
} from "../constants/categoryIcons";
import { useAppTheme } from "../contexts/AppThemeContext";

// Reusable icon-grid + color-swatch picker, used by group icons (Create
// Group / Edit Group) and category icons. Collapsed by default behind a
// summary row — since it's an optional/rarely-changed choice, showing the
// full grids inline every time ate up most of the modal's visible space.
export default function IconColorPicker({
  icon,
  setIcon,
  palette,
  setPalette,
}: {
  icon: string;
  setIcon: (icon: string) => void;
  palette: { bg: string; color: string };
  setPalette: (palette: { bg: string; color: string }) => void;
}) {
  const { colors } = useAppTheme();
  const [expanded, setExpanded] = useState(false);

  return (
    <View style={{ marginBottom: 16 }}>
      <TouchableOpacity
        onPress={() => setExpanded(!expanded)}
        style={{
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: colors.chipBg,
          borderRadius: 14,
          padding: 10,
        }}
      >
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: palette.bg,
            justifyContent: "center",
            alignItems: "center",
            marginRight: 12,
          }}
        >
          <Ionicons name={icon as any} size={22} color={palette.color} />
        </View>
        <Text style={{ flex: 1, fontWeight: "600", color: colors.text }}>
          Icon &amp; Color
        </Text>
        <Ionicons
          name={expanded ? "chevron-up" : "chevron-down"}
          size={18}
          color={colors.subtext}
        />
      </TouchableOpacity>

      {expanded && (
        <View style={{ marginTop: 16 }}>
          <Text style={{ fontWeight: "600", color: colors.text, marginBottom: 8, textAlign: "center" }}>
            Icon
          </Text>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              justifyContent: "center",
              marginBottom: 16,
            }}
          >
            {CATEGORY_ICON_CHOICES.map((iconName) => (
              <TouchableOpacity
                key={iconName}
                onPress={() => setIcon(iconName)}
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 21,
                  justifyContent: "center",
                  alignItems: "center",
                  margin: 4,
                  backgroundColor: icon === iconName ? palette.bg : colors.chipBg,
                  borderWidth: icon === iconName ? 2 : 0,
                  borderColor: palette.color,
                }}
              >
                <Ionicons
                  name={iconName as any}
                  size={20}
                  color={icon === iconName ? palette.color : colors.subtext}
                />
              </TouchableOpacity>
            ))}
          </View>

          <Text style={{ fontWeight: "600", color: colors.text, marginBottom: 8, textAlign: "center" }}>
            Color
          </Text>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              justifyContent: "center",
            }}
          >
            {CATEGORY_COLOR_PRESETS.map((p) => (
              <TouchableOpacity
                key={p.color}
                onPress={() => setPalette(p)}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: p.color,
                  margin: 4,
                  justifyContent: "center",
                  alignItems: "center",
                  borderWidth: palette.color === p.color ? 3 : 0,
                  borderColor: colors.text,
                }}
              >
                {palette.color === p.color && (
                  <Ionicons name="checkmark" size={16} color="#fff" />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}
