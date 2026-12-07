import * as Crypto from 'expo-crypto';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '@/lib/supabase';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const MAX_EDGE = 1600;

export class UploadError extends Error {}

/** Opens the photo library (or camera). Returns a local URI or null if cancelled/denied. */
export async function pickImage(source: 'library' | 'camera' = 'library'): Promise<string | null> {
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new UploadError('Camera access is off. You can enable it in Settings, or choose from your library.');
  }
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, allowsEditing: false, exif: false };
  const res = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (res.canceled || !res.assets[0]) return null;
  return res.assets[0].uri;
}

/** Resizes to ≤1600px, re-encodes as JPEG (strips EXIF/GPS metadata). */
export async function compressImage(uri: string, maxEdge = MAX_EDGE) {
  const probe = await ImageManipulator.manipulate(uri).renderAsync();
  const ctx = ImageManipulator.manipulate(uri);
  const longest = Math.max(probe.width, probe.height);
  if (longest > maxEdge) ctx.resize(probe.width >= probe.height ? { width: maxEdge } : { height: maxEdge });
  const img = await ctx.renderAsync();
  return img.saveAsync({ compress: 0.78, format: SaveFormat.JPEG });
}

export function validateUpload(bytes: number, limit = MAX_UPLOAD_BYTES) {
  if (bytes <= 0) throw new UploadError('That image appears to be empty.');
  if (bytes > limit) throw new UploadError(`That image is too large (max ${Math.round(limit / 1024 / 1024)} MB).`);
}

export type MediaEntity = 'group_restaurant' | 'dish' | 'restaurant_review' | 'dish_review' | 'message';

/** Uploads a photo to media/{group}/{user}/{uuid}.jpg and returns the storage path.
 *  When `entity` is given, an attachments row is recorded for moderation and cleanup. */
export async function uploadGroupImage(groupId: string, userId: string, localUri: string, entity?: { type: MediaEntity; id: string }): Promise<string> {
  const img = await compressImage(localUri);
  const body = await (await fetch(img.uri)).arrayBuffer();
  validateUpload(body.byteLength);
  const path = `${groupId}/${userId}/${Crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from('media').upload(path, body, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  if (entity) await recordAttachment(groupId, path, body.byteLength, img.width, img.height, entity);
  return path;
}

export async function recordAttachment(groupId: string, path: string, bytes: number, width: number, height: number, entity: { type: MediaEntity; id: string }) {
  const { error } = await supabase.from('attachments').insert({ group_id: groupId, storage_path: path, mime_type: 'image/jpeg', byte_size: bytes,
    width, height, entity_type: entity.type, entity_id: entity.id } as never);
  if (error) throw error;
}

export async function uploadAvatar(userId: string, localUri: string): Promise<string> {
  const img = await compressImage(localUri, 512);
  const body = await (await fetch(img.uri)).arrayBuffer();
  validateUpload(body.byteLength, MAX_AVATAR_BYTES);
  const path = `${userId}/${Crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from('avatars').upload(path, body, { contentType: 'image/jpeg' });
  if (error) throw error;
  return path;
}
