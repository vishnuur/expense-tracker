import { StyleSheet } from "react-native";

export const PRIMARY_COLOR = "#4e9cff";
export const BG_COLOR = "#f5f5f5";

export default StyleSheet.create({
  screen: { flex: 1, backgroundColor: BG_COLOR, padding: 16 },

  emptyText: {
    marginTop: 50,
    textAlign: "center",
    color: "#888",
    fontSize: 16,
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
