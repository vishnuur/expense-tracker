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

  expenseRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },

  expenseIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },

  expenseName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#222",
  },

  expenseAmount: {
    fontSize: 15,
    fontWeight: "700",
    color: "#222",
  },

  expenseDate: {
    fontSize: 12,
    color: "#999",
    marginTop: 2,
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
