import { Share } from 'react-native';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';

/** Write content to a temporary cache file and open the native share sheet. */
async function shareTempFile(
  data: ArrayBuffer | string,
  fileName: string,
  options: { mimeType: string; dialogTitle: string; UTI?: string; textFallback?: string }
): Promise<void> {
  const canShareFile = typeof Sharing.isAvailableAsync === 'function' && (await Sharing.isAvailableAsync());
  if (!canShareFile) {
    if (options.textFallback !== undefined) {
      await Share.share({ title: options.dialogTitle, message: options.textFallback });
      return;
    }
    throw new Error('Sharing is not available on this device.');
  }
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  await file.write(data);
  await Sharing.shareAsync(file.uri, {
    mimeType: options.mimeType,
    dialogTitle: options.dialogTitle,
    ...(options.UTI ? { UTI: options.UTI } : {}),
  });
}

/** Save a PDF the server returned and open the share sheet, from which it can be printed or sent. */
export async function sharePdf(data: ArrayBuffer, fileName: string, title: string): Promise<void> {
  await shareTempFile(data, fileName, {
    mimeType: 'application/pdf',
    dialogTitle: title,
    UTI: 'com.adobe.pdf',
  });
}

/** Save a CSV string as a cache file and attach it in the native share sheet, falling back to plain text on web. */
export async function shareCsv(csv: string, fileName: string, title: string): Promise<void> {
  await shareTempFile(csv, fileName, {
    mimeType: 'text/csv',
    dialogTitle: title,
    UTI: 'public.comma-separated-values-text',
    textFallback: csv,
  });
}
