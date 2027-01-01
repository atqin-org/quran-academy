import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import type { Href } from 'expo-router';
import { Platform } from 'react-native';

import type { UserRole } from '@/api/types';
import { managesStudents } from '@/lib/roles';

/** The Android channel every push arrives on. The server sends the same name. */
const CHANNEL = 'default';

/** The publisher's Expo project, set in `app.json` (see `app.config.js`). */
function projectId(): string | null {
  return Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId ?? null;
}

/**
 * Whether this build can receive pushes at all: a phone or tablet, built with the
 * publisher's push project. A build without it works the same, with push off.
 */
export function pushConfigured(): boolean {
  return Platform.OS !== 'web' && projectId() !== null;
}

export type PushPermission = 'granted' | 'denied' | 'undetermined';

export async function pushPermission(): Promise<PushPermission> {
  if (!pushConfigured()) return 'undetermined';
  try {
    const { status } = await Notifications.getPermissionsAsync();
    return status === 'granted' ? 'granted' : status === 'denied' ? 'denied' : 'undetermined';
  } catch {
    return 'undetermined';
  }
}

/**
 * The device's Expo push token, asking the user for permission the first time.
 * Null when the build has no push project, the user refused, or the phone has
 * no push service (no Google Play services, no connection).
 */
export async function requestPushToken(): Promise<string | null> {
  const project = projectId();
  if (Platform.OS === 'web' || project === null) return null;
  try {
    if (Platform.OS === 'android') {
      // Android only asks for permission once a channel exists.
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: 'التنبيهات',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    let { status, canAskAgain } = await Notifications.getPermissionsAsync();
    if (status !== 'granted' && canAskAgain) ({ status } = await Notifications.requestPermissionsAsync());
    if (status !== 'granted') return null;
    return (await Notifications.getExpoPushTokenAsync({ projectId: project })).data;
  } catch (error) {
    // Kept in the device log: without it a phone that gets no pushes gives no clue why.
    console.warn('[push] no token for this device:', error instanceof Error ? error.message : error);
    return null;
  }
}

/** What the server is told about this device. */
export function deviceDescription(): { platform: 'android' | 'ios' | null; device_name: string | null } {
  return {
    platform: Platform.OS === 'android' || Platform.OS === 'ios' ? Platform.OS : null,
    device_name: Device.deviceName ?? Device.modelName ?? null,
  };
}

type PushData = Record<string, unknown>;

/** The account a push is for: what the app gave the server as `client_ref`. Null from an older server. */
export function pushAccount(data: PushData): string | null {
  return typeof data.account === 'string' && data.account !== '' ? data.account : null;
}

const idOf = (value: unknown): string | null =>
  typeof value === 'number' || (typeof value === 'string' && value !== '') ? String(value) : null;

/** The screen that deals with a push, for the role of the account it is for. */
export function pushDestination(data: PushData, role: UserRole): Href {
  const sessionId = idOf(data.session_id);
  const studentId = idOf(data.student_id);
  switch (data.type) {
    case 'session_starting_soon':
    case 'session_attendance_reminder':
    case 'session_attendance_pending':
      return sessionId ? { pathname: '/session/[id]', params: { id: sessionId } } : '/notifications';
    case 'payment_overdue':
      return studentId
        ? { pathname: managesStudents(role) ? '/balance/[id]' : '/student/[id]', params: { id: studentId } }
        : '/notifications';
    default:
      return '/notifications';
  }
}
