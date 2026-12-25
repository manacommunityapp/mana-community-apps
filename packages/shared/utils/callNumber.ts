import { Alert, Linking } from "react-native";

/** Opens the phone's dialler. If it can't, shows the number so it can still be called. */
export async function callNumber(number: string): Promise<void> {
  try {
    await Linking.openURL(`tel:${number.replace(/[^\d+]/g, "")}`);
  } catch {
    Alert.alert("Could not open the phone app", `Please call ${number}.`);
  }
}
