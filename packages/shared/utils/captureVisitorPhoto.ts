import * as ImagePicker from 'expo-image-picker';

/** Takes a visitor's photo. Returns undefined if the guard skips it or the camera is not allowed. */
export async function captureVisitorPhoto(): Promise<string | undefined> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return undefined;
  const captured = await ImagePicker.launchCameraAsync({ base64: true, quality: 0.55, allowsEditing: false });
  const asset = captured.canceled ? undefined : captured.assets[0];
  if (!asset) return undefined;
  return asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri;
}
