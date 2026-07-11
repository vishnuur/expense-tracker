import { StyleSheet } from "react-native";
import { AppThemeColors } from "../../constants/appTheme";

export default function createHomeStyles(colors: AppThemeColors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background, padding: 16 },

    emptyText: {
      marginTop: 20,
      textAlign: "center",
      color: colors.subtext,
      fontSize: 16,
    },

    headerRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      marginBottom: 20,
    },

    headerTitle: {
      fontSize: 28,
      fontWeight: "800",
      color: colors.text,
    },

    headerGreeting: {
      fontSize: 15,
      color: colors.subtext,
      marginTop: 4,
    },

    logoutBtn: {
      padding: 4,
    },

    notificationDot: {
      position: "absolute",
      top: 2,
      right: 2,
      width: 9,
      height: 9,
      borderRadius: 5,
      backgroundColor: colors.danger,
      borderWidth: 1.5,
      borderColor: colors.background,
    },

    sectionHeaderRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 12,
    },

    sectionTitle: {
      fontSize: 20,
      fontWeight: "700",
      color: colors.text,
    },

    summaryPeriodLabel: {
      fontSize: 14,
      color: colors.subtext,
    },

    summaryRow: {
      flexDirection: "row",
    },

    summaryCard: {
      flex: 1,
      backgroundColor: colors.card,
      borderRadius: 16,
      padding: 12,
      shadowColor: "#000",
      shadowOpacity: 0.05,
      shadowRadius: 6,
      elevation: 2,
    },

    summaryIconCircle: {
      width: 34,
      height: 34,
      borderRadius: 17,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 8,
    },

    summaryLabel: {
      fontSize: 12,
      color: colors.subtext,
      marginBottom: 4,
    },

    summaryValue: {
      fontSize: 16,
      fontWeight: "800",
      color: colors.text,
      marginBottom: 6,
    },

    summaryChangeText: {
      fontSize: 12,
      fontWeight: "700",
    },

    summaryChangeSubtext: {
      fontSize: 12,
      color: colors.subtext,
    },

    bannerCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.primaryTint,
      borderRadius: 18,
      padding: 16,
      marginTop: 24,
    },

    bannerImageWrap: {
      width: 84,
      height: 84,
      marginRight: 14,
    },

    bannerImage: {
      width: "100%",
      height: "100%",
    },

    bannerBadge: {
      position: "absolute",
      top: -4,
      left: -4,
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: colors.success,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 2,
      borderColor: colors.primaryTint,
    },

    bannerTextWrap: {
      flex: 1,
    },

    bannerTitle: {
      fontSize: 16,
      fontWeight: "800",
      color: colors.text,
      marginBottom: 4,
    },

    bannerSubtitle: {
      fontSize: 13,
      color: colors.subtext,
      lineHeight: 18,
    },

    fab: {
      position: "absolute",
      right: 20,
      bottom: 30,
      backgroundColor: colors.primary,
      width: 60,
      height: 60,
      borderRadius: 30,
      justifyContent: "center",
      alignItems: "center",
      elevation: 4,
    },
  });
}
