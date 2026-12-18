import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { ApiError, publicApi } from '@/api/client';
import { Banner } from '@/components/ui/banner';
import { BottomSheet, SheetBody, SheetFooter, SheetHeader } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Txt } from '@/components/ui/txt';
import { counted, STATUS_LABEL } from '@/lib/labels';
import { useAuth } from '@/store/auth-store';
import { useSyncState } from '@/sync/hooks';
import { syncStore, type FailedMutation, type Mutation } from '@/sync/store';
import { useTheme } from '@/theme/use-theme';

/** A change sent straight away never shows the notice; only one that has been waiting this long does. */
const WAITING_AFTER = 3000;

function changes(count: number): string {
  return counted(count, { one: 'تغيير واحد', two: 'تغييران', few: 'تغييرات', many: 'تغييرًا' });
}

function describe(mutation: Mutation): string {
  switch (mutation.kind) {
    case 'status':
      return mutation.status === null ? 'إلغاء حالة الحضور' : `الحضور: ${STATUS_LABEL[mutation.status]}`;
    case 'memorization':
      return 'تسجيل الحفظ';
    case 'repetitions':
      return 'تسجيل التكرار';
  }
}

/** True once the given change has been queued for a while. */
function useWaiting(oldest: Mutation | undefined): boolean {
  const [waitingId, setWaitingId] = useState<string | null>(null);
  const id = oldest?.id;
  const createdAt = oldest?.createdAt ?? 0;
  useEffect(() => {
    if (!id) return;
    const timer = setTimeout(() => setWaitingId(id), Math.max(0, createdAt + WAITING_AFTER - Date.now()));
    return () => clearTimeout(timer);
  }, [id, createdAt]);
  return id !== undefined && waitingId === id;
}

/**
 * Says when the app is working offline, how many changes are waiting to be
 * sent, and whether the server refused any.
 */
export function SyncBanner() {
  const { account } = useAuth();
  const sync = useSyncState();
  const [showFailed, setShowFailed] = useState(false);

  const pending = account ? sync.outbox.filter((item) => item.accountId === account.id) : [];
  const failed = account ? sync.failed.filter((item) => item.mutation.accountId === account.id) : [];
  const waiting = useWaiting(pending[0]);

  if (!account || (sync.online && !waiting && failed.length === 0)) return null;

  /** Ask the server itself: any answer at all means it is reachable again. */
  const reconnect = () =>
    publicApi.server(account.baseUrl).then(
      () => syncStore.setOnline(true),
      (error: unknown) => {
        if (error instanceof ApiError && error.status !== 0) syncStore.setOnline(true);
      },
    );

  return (
    <View style={{ gap: 8 }}>
      {!sync.online ? (
        <Banner
          icon="wifiOff"
          title="أنت غير متصل"
          text={
            pending.length > 0
              ? `${changes(pending.length)} بانتظار المزامنة. تُرسل عند عودة الإنترنت.`
              : 'تعرض آخر نسخة محفوظة. ما تسجّله يُرسل عند عودة الإنترنت.'
          }
          action="تحديث"
          onAction={reconnect}
          testID="sync-offline"
        />
      ) : waiting ? (
        <Banner
          icon="refresh"
          title={`بانتظار المزامنة · ${changes(pending.length)}`}
          text="سيُرسل تلقائيًا عند تحسّن الاتصال."
          action="أرسل الآن"
          onAction={syncStore.requestFlush}
          testID="sync-pending"
        />
      ) : null}

      {failed.length > 0 ? (
        <Banner
          icon="circleAlert"
          tone="danger"
          title={`لم يُحفظ ${changes(failed.length)}`}
          text="رفضها السيرفر. راجعها وأعد إدخالها إن لزم."
          action="التفاصيل"
          onAction={() => setShowFailed(true)}
          testID="sync-failed"
        />
      ) : null}

      <FailedSheet
        visible={showFailed && failed.length > 0}
        items={failed}
        onClose={() => setShowFailed(false)}
        onDismiss={() => {
          syncStore.dismissFailed(account.id);
          setShowFailed(false);
        }}
      />
    </View>
  );
}

type FailedSheetProps = {
  visible: boolean;
  items: FailedMutation[];
  onClose: () => void;
  onDismiss: () => void;
};

/** The changes the server refused, with its reason for each. */
function FailedSheet({ visible, items, onClose, onDismiss }: FailedSheetProps) {
  const theme = useTheme();
  return (
    <BottomSheet visible={visible} onClose={onClose} maxHeightRatio={0.7}>
      <SheetHeader title="تغييرات لم تُحفظ" subtitle="تُعرض الآن البيانات المحفوظة في السيرفر" onClose={onClose} />
      <SheetBody>
        {items.map(({ mutation, error }) => (
          <Card key={mutation.id}>
            <Txt weight={600}>{`${mutation.studentName} · ${describe(mutation)}`}</Txt>
            <Txt variant="bodyXs" color={theme.fgMuted}>
              {`الجلسة ${mutation.sessionId}`}
            </Txt>
            <Txt variant="bodySm" color={theme.dangerFg}>
              {error}
            </Txt>
          </Card>
        ))}
      </SheetBody>
      <SheetFooter>
        <Button label="تم، إخفاء التنبيه" size="lg" onPress={onDismiss} testID="sync-failed-dismiss" />
      </SheetFooter>
    </BottomSheet>
  );
}
