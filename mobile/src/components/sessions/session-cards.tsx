import { StyleSheet, View } from 'react-native';

import type { ApiSession } from '@/api/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { ProgressBar } from '@/components/ui/progress';
import { ltr, Txt } from '@/components/ui/txt';
import { dateParts, timeRange, weekday, type SessionPhase } from '@/lib/labels';
import { radius } from '@/theme/tokens';
import { toneColor, type Tone } from '@/theme/tone';
import { useTheme } from '@/theme/use-theme';

type DateTileProps = { date: string; raised?: boolean; tone?: Tone };

/** Day and month. A tone tints it: green for the session running now, blue for ones to come. */
export function DateTile({ date, raised = false, tone = 'neutral' }: DateTileProps) {
  const theme = useTheme();
  const { day, month } = dateParts(date);
  const tint = toneColor(theme, tone);
  const plain = tone === 'neutral';
  return (
    <View style={[styles.tile, { backgroundColor: plain ? (raised ? theme.background : theme.subtle) : tint.soft }]}>
      <Txt variant="numMd" lh={24} align="center" color={plain ? undefined : tint.text}>
        {day}
      </Txt>
      <Txt size={12} lh={16} color={plain ? theme.fgMuted : tint.text} align="center" numberOfLines={1}>
        {month}
      </Txt>
    </View>
  );
}

type SessionCardProps = {
  session: ApiSession;
  phase: SessionPhase;
  /** Students with a status, including ones still waiting to be sent. */
  recorded: number;
  onPress: () => void;
};

/** Today's session: the one thing to do on the home screen. */
export function SessionHero({ session, phase, recorded, onPress }: SessionCardProps) {
  const theme = useTheme();
  const expected = session.expected_count ?? 0;
  const live = phase === 'live';
  const complete = expected > 0 && recorded >= expected;
  return (
    <Card emphasis style={styles.hero} testID={`session-card-${session.id}`}>
      <View style={styles.heroTop}>
        <Badge raised dot tone={live ? 'success' : 'neutral'} label={live ? 'حصة اليوم · الآن' : 'حصة اليوم'} />
        <Txt variant="bodySm" color={theme.fgMuted} numberOfLines={1} style={styles.shrink}>
          {session.program?.name ?? ''}
        </Txt>
      </View>
      <View>
        <Txt variant="h2">{`الجلسة ${session.id}`}</Txt>
        <Txt color={theme.fgSecondary}>{timeRange(session)}</Txt>
        {session.is_optional ? (
          <Txt variant="bodyXs" color={theme.fgMuted}>
            حصة اختيارية · لا تُخصم من الرصيد
          </Txt>
        ) : null}
      </View>
      <View style={styles.heroProgress}>
        <Txt weight={600}>{`سُجّل ${recorded} من ${expected}`}</Txt>
        <ProgressBar percent={expected ? (recorded / expected) * 100 : 0} height={8} />
      </View>
      <Button
        label={complete ? 'مراجعة الحضور' : recorded > 0 ? 'متابعة تسجيل الحضور' : 'بدء تسجيل الحضور'}
        icon="arrowLeft"
        size="lg"
        onPress={onPress}
        testID={`session-open-${session.id}`}
      />
    </Card>
  );
}

type SessionRowProps = SessionCardProps & {
  /** Off when the list is already filtered to one program. */
  showProgram?: boolean;
};

export function SessionRow({ session, phase, recorded, showProgram = true, onPress }: SessionRowProps) {
  const theme = useTheme();
  const live = phase === 'live';
  return (
    <Card
      emphasis={live}
      onPress={onPress}
      style={styles.row}
      accessibilityLabel={`الجلسة ${session.id}، ${weekday(session.session_date)}، ${timeRange(session)}`}
      testID={`session-card-${session.id}`}>
      <DateTile date={session.session_date} raised={live} tone={live ? 'success' : phase === 'past' ? 'neutral' : 'info'} />
      <View style={styles.fill}>
        <Txt variant="bodyLg" lh={24} weight={500} numberOfLines={1}>
          {`الجلسة ${session.id}`}
        </Txt>
        <Txt variant="bodySm" color={theme.fgMuted} numberOfLines={1}>
          {`${weekday(session.session_date)} · ${timeRange(session)}`}
        </Txt>
        {showProgram && session.program ? (
          <Txt variant="bodyXs" color={theme.fgMuted} numberOfLines={1}>
            {session.program.name}
          </Txt>
        ) : null}
      </View>
      {live ? (
        <Badge raised dot tone="success" label="الآن" />
      ) : phase === 'past' || recorded > 0 ? (
        <View style={styles.counts}>
          <Txt variant="numSm" align="center">
            {ltr(`${recorded}/${session.expected_count ?? 0}`)}
          </Txt>
          <Txt size={12} lh={16} color={theme.fgMuted} align="center">
            مسجّل
          </Txt>
        </View>
      ) : null}
      <Icon name="chevronLeft" size={18} color={theme.fgSubtle} />
    </Card>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  shrink: {
    flexShrink: 1,
  },
  tile: {
    width: 52,
    paddingVertical: 5,
    alignItems: 'center',
    borderRadius: 10,
  },
  hero: {
    padding: 20,
    gap: 16,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  heroProgress: {
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.xl,
  },
  counts: {
    minWidth: 44,
  },
});
