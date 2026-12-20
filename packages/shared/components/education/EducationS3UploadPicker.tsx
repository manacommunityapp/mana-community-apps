import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { mediaService } from '@/services/mediaService';
import { edStyles as s } from './educationStyles';

interface Props {
  communityId: number;
  moduleId: string;
  label?: string;
  onUploaded: (mediaId: string, fileName: string) => void;
}

/**
 * Reusable S3 Upload Picker for Mobile Education forms.
 * Picks a document/image via expo-document-picker and uploads via mediaService (S3 presigned + multipart fallback).
 */
export function EducationS3UploadPicker({
  communityId,
  moduleId,
  label = 'Upload file to S3',
  onUploaded,
}: Props) {
  const [busy, setBusy] = useState(false);

  const pickAndUpload = async () => {
    if (!communityId) {
      Alert.alert('Unavailable', 'Community context is required for S3 upload.');
      return;
    }
    try {
      const picked = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      if (picked.canceled || !picked.assets?.length) return;
      const asset = picked.assets[0];
      setBusy(true);
      const mime = asset.mimeType ?? 'application/octet-stream';
      const mediaType = mime.startsWith('image/') ? 'IMAGE' : mime.startsWith('video/') ? 'VIDEO' : 'DOCUMENT';
      const res = await mediaService.uploadMedia(
        { uri: asset.uri, name: asset.name, type: mime, size: asset.size },
        { module: 'EDUCATION', moduleId, communityId, mediaType, caption: asset.name },
      );
      onUploaded(res.id, asset.name);
      Alert.alert('Uploaded to S3', `${asset.name} (${res.id.slice(0, 8)}…)`);
    } catch (e) {
      Alert.alert('S3 Upload Failed', e instanceof Error ? e.message : 'Unable to upload file');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={s.row}>
      <Pressable style={s.btnOutline} disabled={busy || !communityId} onPress={pickAndUpload}>
        <Text style={s.btnOutlineText}>{busy ? 'Uploading…' : label}</Text>
      </Pressable>
    </View>
  );
}
