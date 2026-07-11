import { useAppTheme } from "@/contexts/AppThemeContext";
import { Modal, Text, TouchableOpacity, View } from "react-native";

type Props = {
  visible: boolean;
  title: string;
  message: string;
  cancelText?: string;
  confirmText?: string;
  destructive?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

// Themed stand-in for Alert.alert — mirrors the overlay+rounded-card style
// already used by every other modal in this app (Add Expense, Settle Up,
// Add Member) instead of falling back to the OS's plain gray dialog.
export default function ConfirmModal({
  visible,
  title,
  message,
  cancelText = "Cancel",
  confirmText = "Confirm",
  destructive = false,
  onCancel,
  onConfirm,
}: Props) {
  const { colors } = useAppTheme();

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onCancel}>
      <View
        style={{
          flex: 1,
          backgroundColor: colors.overlay,
          justifyContent: "center",
          alignItems: "center",
          padding: 24,
        }}
      >
        <View
          style={{
            width: "100%",
            maxWidth: 340,
            backgroundColor: colors.card,
            borderRadius: 20,
            padding: 22,
            shadowColor: "#000",
            shadowOpacity: 0.2,
            shadowRadius: 12,
            elevation: 8,
          }}
        >
          <Text style={{ fontSize: 18, fontWeight: "700", color: colors.text, marginBottom: 10 }}>
            {title}
          </Text>
          <Text style={{ fontSize: 14, color: colors.subtext, lineHeight: 20, marginBottom: 22 }}>
            {message}
          </Text>
          <View style={{ flexDirection: "row" }}>
            <TouchableOpacity
              onPress={onCancel}
              style={{
                flex: 1,
                padding: 14,
                borderRadius: 12,
                backgroundColor: colors.chipBg,
                alignItems: "center",
                marginRight: 10,
              }}
            >
              <Text style={{ color: colors.text, fontWeight: "600" }}>{cancelText}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onConfirm}
              style={{
                flex: 1,
                padding: 14,
                borderRadius: 12,
                backgroundColor: destructive ? colors.danger : colors.primary,
                alignItems: "center",
              }}
            >
              <Text style={{ color: "#fff", fontWeight: "700" }}>{confirmText}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}
