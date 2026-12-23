import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';

/** Save a PDF the server returned and open the share sheet, from which it can be printed or sent. */
export async function sharePdf(data: ArrayBuffer, fileName: string, title: string): Promise<void> {
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  await file.write(data);
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device.');
  }
  await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', dialogTitle: title, UTI: 'com.adobe.pdf' });
}
