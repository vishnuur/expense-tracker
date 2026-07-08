import { StyleSheet } from "react-native";

export const PRIMARY_COLOR = "#4e9cff";
export const BG_COLOR = "#f5f5f5";

export default StyleSheet.create({
  screen: { flex: 1, backgroundColor: BG_COLOR, padding: 16 },

  emptyText: {
    marginTop: 20,
    textAlign: "center",
    color: "#888",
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
    color: "#1a1a1a",
  },

  headerGreeting: {
    fontSize: 15,
    color: "#8e8e93",
    marginTop: 4,
  },

  logoutBtn: {
    padding: 4,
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
    color: "#1a1a1a",
  },

  summaryPeriodLabel: {
    fontSize: 14,
    color: "#8e8e93",
  },

  summaryRow: {
    flexDirection: "row",
  },

  summaryCard: {
    flex: 1,
    backgroundColor: "#fff",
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
    color: "#8e8e93",
    marginBottom: 4,
  },

  summaryValue: {
    fontSize: 16,
    fontWeight: "800",
    color: "#1a1a1a",
    marginBottom: 6,
  },

  summaryChangeText: {
    fontSize: 12,
    fontWeight: "700",
  },

  summaryChangeSubtext: {
    fontSize: 12,
    color: "#8e8e93",
  },

  bannerCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E3ECFB",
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
    backgroundColor: "#2e7d32",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#E3ECFB",
  },

  bannerTextWrap: {
    flex: 1,
  },

  bannerTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#1a1a1a",
    marginBottom: 4,
  },

  bannerSubtitle: {
    fontSize: 13,
    color: "#5f6b7a",
    lineHeight: 18,
  },

  fab: {
    position: "absolute",
    right: 20,
    bottom: 30,
    backgroundColor: PRIMARY_COLOR,
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: "center",
    alignItems: "center",
    elevation: 4,
  },
});
