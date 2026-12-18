import { StyleSheet, View } from 'react-native';

import type { ApiActivity } from '@/api/types';
import { DateTile } from '@/components/sessions/session-cards';
import { Txt } from '@/components/ui/txt';
import { counted, RATING_LABEL, weekday } from '@/lib/labels';
import { ratingColor } from '@/theme/tone';
import { useTheme } from '@/theme/use-theme';

const thumnsCount = (count: number) => counted(count, { one: 'ثمن واحد', two: 'ثمنان', few: 'أثمان', many: 'ثمنًا' });

/** Latest memorization and repetition records, newest first. */
export function ActivityList({ items }: { items: ApiActivity[] }) {
  const theme = useTheme();
  if (items.length === 0) {
    return <Txt color={theme.fgMuted}>لا يوجد حفظ أو تكرار مسجّل بعد.</Txt>;
  }
  return (
    <View>
      {items.map((item, index) => (
        <View
          key={index}
          style={[styles.row, index > 0 && { borderTopWidth: 1, borderTopColor: theme.borderSubtle }]}
          testID="activity-row">
          {item.date ? <DateTile date={item.date} /> : null}
          <View style={styles.fill}>
            <Txt weight={500}>
              {`${item.type === 'memorization' ? 'الحفظ' : 'التكرار'}${item.date ? ` · ${weekday(item.date)}` : ''}`}
            </Txt>
            <Txt variant="bodySm" color={theme.fgMuted}>
              {[
                item.hizb_number !== null && `الحزب ${item.hizb_number}`,
                item.thoman_number !== null && `الثمن ${item.thoman_number}`,
                item.count !== null && item.count > 0 && thumnsCount(item.count),
              ]
                .filter(Boolean)
                .join(' · ')}
            </Txt>
          </View>
          {item.rating ? (
            <Txt variant="bodySm" weight={500} color={ratingColor(theme, item.rating)}>
              {RATING_LABEL[item.rating]}
            </Txt>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  fill: {
    flex: 1,
  },
});
