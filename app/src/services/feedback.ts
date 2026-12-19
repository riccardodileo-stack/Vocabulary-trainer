// Sends a feedback (domain/feedback.ts) to the server: the optional screenshot to the private
// bucket "feedback", the texts with submit_feedback, then asks feedback-mail to mail it to the
// team. The mail is a bonus: if it fails the feedback is saved anyway.
// See supabase/migrations/*_feedback.sql and supabase/functions/feedback-mail on `server`.

import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { newPhotoPath } from '@/domain/account';
import { cleanFeedbackText, type FeedbackDraft } from '@/domain/feedback';

import { supabase } from './supabase';

/** Screenshots are made smaller before leaving: enough to read, light to send. */
const SCREENSHOT_WIDTH = 1080;

/** Opens the gallery to choose a screenshot. Returns its uri, or null if closed. */
export async function pickScreenshot(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  return result.canceled || !result.assets?.[0] ? null : result.assets[0].uri;
}

async function uploadScreenshot(userId: string, uri: string): Promise<string> {
  const context = ImageManipulator.manipulate(uri);
  context.resize({ width: SCREENSHOT_WIDTH });
  const image = await context.renderAsync();
  const small = await image.saveAsync({ compress: 0.7, format: SaveFormat.JPEG });
  const bytes = Platform.OS === 'web' ? await (await fetch(small.uri)).arrayBuffer() : await new File(small.uri).bytes();
  const path = newPhotoPath(userId);
  const { error } = await supabase.storage.from('feedback').upload(path, bytes, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  return path;
}

/** Sends the feedback. Throws on errors (offline, too_many_feedback, …). */
export async function sendFeedback(draft: FeedbackDraft, screenshotUri: string | null, uiLanguage: string): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) throw new Error('not_signed_in');

  const screenshot = screenshotUri ? await uploadScreenshot(userId, screenshotUri) : null;
  const { data: id, error } = await supabase.rpc('submit_feedback', {
    p_liked: cleanFeedbackText(draft.liked),
    p_disliked: cleanFeedbackText(draft.disliked),
    p_problems: cleanFeedbackText(draft.problems),
    p_rating: draft.rating,
    p_screenshot: screenshot,
    p_context: {
      appVersion: Constants.expoConfig?.version ?? null,
      platform: Platform.OS,
      osVersion: Device.osVersion ?? String(Platform.Version ?? ''),
      device: [Device.manufacturer, Device.modelName].filter(Boolean).join(' ') || null,
      uiLanguage,
    },
  });
  if (error) throw error;
  // The mail to the team: best effort, never blocks the user
  supabase.functions.invoke('feedback-mail', { body: { id } }).catch(() => undefined);
}
