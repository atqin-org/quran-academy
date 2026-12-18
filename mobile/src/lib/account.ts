import type { Account } from '@/store/auth-store';

export const APP_VERSION = '1.0.0';

/** The user's club, or the first one and how many more. */
export function clubLabel(account: Account): string {
  const { clubs } = account.user;
  if (clubs.length === 0) return account.serverName;
  return clubs.length === 1 ? clubs[0].name : `${clubs[0].name} +${clubs.length - 1}`;
}
