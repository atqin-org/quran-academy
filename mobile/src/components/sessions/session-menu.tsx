import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ApiError } from '@/api/client';
import type { ApiSession, ApiSessionSheet, SessionInput } from '@/api/types';
import { SessionFormSheet } from '@/components/sessions/session-form-sheet';
import { ConfirmSheet } from '@/components/sheets/confirm-sheet';
import { BottomSheet, SheetBody, SheetHeader } from '@/components/ui/bottom-sheet';
import { IconButton } from '@/components/ui/button';
import { Group, GroupRow } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { SwitchMark } from '@/components/ui/switch';
import { useToast } from '@/components/ui/toast';
import { Txt } from '@/components/ui/txt';
import { setAutoScroll, useAutoScroll } from '@/lib/auto-scroll';
import { slashDate, timeRange, weekday } from '@/lib/labels';
import { useAuth } from '@/store/auth-store';
import { cacheKey, syncStore } from '@/sync/store';
import { useTheme } from '@/theme/use-theme';

type Step = 'menu' | 'edit' | 'optional' | 'cancel' | null;

type SessionMenuProps = {
  session: ApiSession;
  /** On the attendance list: also offer the auto-scroll switch. */
  withAutoScroll?: boolean;
  /** After the session was canceled: it has left the lists. */
  onCanceled?: () => void;
};

const NEEDS_CONNECTION = 'يحتاج هذا التغيير إلى اتصال بالإنترنت.';

/** The button that opens a session's settings: its date and time, optional or not, and canceling it. */
export function SessionMenu({ session, withAutoScroll = false, onCanceled }: SessionMenuProps) {
  const theme = useTheme();
  const toast = useToast();
  const { account, api } = useAuth();
  const [step, setStep] = useState<Step>(null);
  const [working, setWorking] = useState(false);
  const autoScroll = useAutoScroll();

  const canceled = session.status === 'canceled';
  const close = () => setStep(null);
  const messageOf = (error: unknown) =>
    error instanceof ApiError ? (error.status === 0 ? NEEDS_CONNECTION : error.message) : 'تعذّر الحفظ';

  /** Shows the server's answer on the open sheet at once, then loads every list that shows the session again. */
  const done = (result: ApiSession, text: string) => {
    if (account) {
      const key = cacheKey.sheet(account.id, session.id);
      const sheet = syncStore.getState().cache[key]?.data as ApiSessionSheet | undefined;
      if (sheet) syncStore.putCache(key, { ...sheet, session: { ...sheet.session, ...result } });
    }
    syncStore.refresh();
    toast({ text });
  };

  const saveDate = async (input: SessionInput) => {
    if (!api) return;
    let result: ApiSession;
    try {
      result = await api.updateSession(session.id, input);
    } catch (error) {
      throw new Error(messageOf(error));
    }
    close();
    done(result, `الحصة الآن ${weekday(result.session_date)} ${slashDate(result.session_date)}.`);
  };

  const run = async (action: () => Promise<ApiSession>, text: string, after?: () => void) => {
    if (!api) return;
    setWorking(true);
    try {
      const result = await action();
      close();
      done(result, text);
      after?.();
    } catch (error) {
      close();
      toast({ text: messageOf(error), tone: 'danger' });
    }
    setWorking(false);
  };

  const makeOptional = !session.is_optional;
  // A user limited to some groups records their students in a whole-class session but cannot change it.
  const canManage = session.program?.can_manage !== false;

  if (!canManage && !withAutoScroll) return null;

  return (
    <>
      <IconButton icon="settings" label="إعدادات الحصة" onPress={() => setStep('menu')} testID="session-menu" />

      <BottomSheet visible={step === 'menu'} onClose={close} dialogWidth={460}>
        <SheetHeader
          title={`الجلسة ${session.id}`}
          subtitle={`${weekday(session.session_date)} ${slashDate(session.session_date)} · ${timeRange(session)}`}
          onClose={close}
        />
        <SheetBody>
          <Group>
            {canManage ? (
              <GroupRow
                icon="calendar"
                title="تعديل الموعد"
                caption="التاريخ ووقت البداية والنهاية"
                onPress={() => setStep('edit')}
                testID="session-edit"
              />
            ) : null}
            {canManage ? (
              <Pressable
                onPress={() => setStep('optional')}
                style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.subtle }]}
                accessibilityRole="switch"
                accessibilityState={{ checked: session.is_optional }}
                testID="session-optional">
                <Icon name="shieldCheck" size={20} color={theme.fgSecondary} />
                <View style={styles.fill}>
                  <Txt weight={500}>حصة اختيارية</Txt>
                  <Txt variant="bodyXs" color={theme.fgMuted}>
                    لا تُخصم من رصيد الطلاب
                  </Txt>
                </View>
                <SwitchMark on={session.is_optional} />
              </Pressable>
            ) : null}
            {withAutoScroll ? (
              <Pressable
                onPress={() => setAutoScroll(!autoScroll)}
                style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.subtle }]}
                accessibilityRole="switch"
                accessibilityState={{ checked: autoScroll }}
                testID="session-auto-scroll">
                <Icon name="chevronDown" size={20} color={theme.fgSecondary} />
                <View style={styles.fill}>
                  <Txt weight={500}>تمرير تلقائي</Txt>
                  <Txt variant="bodyXs" color={theme.fgMuted}>
                    ينتقل إلى الطالب التالي بعد تسجيل الحالة
                  </Txt>
                </View>
                <SwitchMark on={autoScroll} />
              </Pressable>
            ) : null}
            {canceled ? (
              <GroupRow icon="ban" title="الحصة ملغاة" caption="لا تظهر في قائمة الحصص" />
            ) : !canManage ? null : (
              <GroupRow
                icon="ban"
                title="إلغاء الحصة"
                caption="تخرج من قائمة الحصص ويبقى ما سُجّل فيها"
                onPress={() => setStep('cancel')}
                testID="session-cancel"
              />
            )}
          </Group>
        </SheetBody>
      </BottomSheet>

      <SessionFormSheet
        visible={step === 'edit'}
        title="تعديل الموعد"
        subtitle={session.program?.name}
        submit="حفظ الموعد"
        initial={session}
        onSubmit={saveDate}
        onClose={close}
      />

      <ConfirmSheet
        visible={step === 'optional'}
        title={makeOptional ? 'جعل الحصة اختيارية؟' : 'جعل الحصة إلزامية؟'}
        text={
          makeOptional
            ? 'الحصة الاختيارية لا تُخصم من الرصيد. كل طالب سُجّل فيها بحالة تخصم حصة يستعيد حصته.'
            : 'الحصة الإلزامية تُخصم من الرصيد. كل طالب سُجّل فيها بحالة غير «غائب بعذر» تُخصم منه حصة.'
        }
        confirm={makeOptional ? 'جعلها اختيارية' : 'جعلها إلزامية'}
        danger={false}
        loading={working}
        onConfirm={() =>
          run(
            () => api!.setSessionOptional(session.id, makeOptional),
            makeOptional ? 'أصبحت الحصة اختيارية.' : 'أصبحت الحصة إلزامية.',
          )
        }
        onClose={close}
        testID="confirm-optional"
      />

      <ConfirmSheet
        visible={step === 'cancel'}
        title="إلغاء الحصة؟"
        subtitle={`${weekday(session.session_date)} ${slashDate(session.session_date)} · ${session.program?.name ?? ''}`}
        text="تخرج الحصة من القائمة وتبقى في السجل كملغاة. الحضور المسجّل فيها والأرصدة لا تتغيّر. لا يمكن التراجع عن الإلغاء."
        confirm="إلغاء الحصة"
        cancel="رجوع"
        loading={working}
        onConfirm={() => run(() => api!.cancelSession(session.id), 'أُلغيت الحصة.', onCanceled)}
        onClose={close}
        testID="confirm-cancel"
      />
    </>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
});
