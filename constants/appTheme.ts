export type ThemePreference = "light" | "dark" | "auto";
export type Scheme = "light" | "dark";

export interface AppThemeColors {
  background: string;
  card: string;
  text: string;
  subtext: string;
  border: string;
  inputBackground: string;
  inputBorder: string;
  placeholder: string;
  primary: string;
  primaryTint: string;
  danger: string;
  dangerBg: string;
  success: string;
  successBg: string;
  pendingBg: string;
  pendingBorder: string;
  tabBarBackground: string;
  tabBarInactive: string;
  overlay: string;
  chipBg: string;
  divider: string;
  statusBarStyle: "light" | "dark";
}

export const LIGHT_COLORS: AppThemeColors = {
  background: "#f5f6fa",
  card: "#ffffff",
  text: "#1a1a1a",
  subtext: "#8e8e93",
  border: "#e5e7eb",
  inputBackground: "#f9f9f9",
  inputBorder: "#ccc",
  placeholder: "#888888",
  primary: "#1779ff",
  primaryTint: "#E3ECFB",
  danger: "#e53935",
  dangerBg: "#FDEAEA",
  success: "#2e7d32",
  successBg: "#E9F7EF",
  pendingBg: "#FFF5F5",
  pendingBorder: "#FDDCDC",
  tabBarBackground: "#ffffff",
  tabBarInactive: "#8e8e93",
  overlay: "rgba(0,0,0,0.45)",
  chipBg: "#EEF0F4",
  divider: "#eeeeee",
  statusBarStyle: "dark",
};

export const DARK_COLORS: AppThemeColors = {
  background: "#0B1220",
  card: "#141B2E",
  text: "#F2F5F9",
  subtext: "#8D97AC",
  border: "#243049",
  inputBackground: "#1A2338",
  inputBorder: "#2B3752",
  placeholder: "#7C879C",
  primary: "#4C9BFF",
  primaryTint: "#1B2A44",
  danger: "#FF6B6B",
  dangerBg: "#3A1F24",
  success: "#5FCB92",
  successBg: "#1B3327",
  pendingBg: "#2A1518",
  pendingBorder: "#4A2530",
  tabBarBackground: "#0F1626",
  tabBarInactive: "#6E7A90",
  overlay: "rgba(0,0,0,0.65)",
  chipBg: "#1E293D",
  divider: "#22304A",
  statusBarStyle: "light",
};
