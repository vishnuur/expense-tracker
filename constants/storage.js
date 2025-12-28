import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "groups";

export const saveGroups = async (groups) => {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(groups));
  } catch (error) {
    console.log("Error saving groups", error);
  }
};

export const loadGroups = async () => {
  try {
    const data = await AsyncStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.log("Error loading groups", error);
    return [];
  }
};
