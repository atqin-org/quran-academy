import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { BottomSheet, SheetBody, SheetHeader } from '@/components/ui/bottom-sheet';
import { Icon } from '@/components/ui/icon';
import { SearchField } from '@/components/ui/input';
import { Txt } from '@/components/ui/txt';
import { radius } from '@/theme/tokens';
import { useSelection, useTheme } from '@/theme/use-theme';

export type PickerOption<T> = {
  value: T;
  label: string;
  /** Secondary text, shown in list layout only. */
  hint?: string;
};

type OptionGridProps = {
  options: { value: number; label: string }[];
  selected: number | null;
  columns: number;
  onSelect: (value: number) => void;
  idPrefix?: string;
};

/** Short labels in a grid, e.g. hizb numbers. */
export function OptionGrid({ options, selected, columns, onSelect, idPrefix = 'option' }: OptionGridProps) {
  const theme = useTheme();
  const selection = useSelection();
  return (
    <View style={styles.grid}>
      {options.map((option) => {
        const active = option.value === selected;
        return (
          <View key={option.value} style={[styles.cell, { width: `${100 / columns}%` }]}>
            <Pressable
              onPress={() => onSelect(option.value)}
              style={({ pressed }) => [
                styles.cellBox,
                {
                  backgroundColor: active ? selection.fill : pressed ? theme.subtle : theme.background,
                  borderColor: active ? selection.fill : theme.border,
                },
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              testID={`${idPrefix}-${option.value}`}>
              <Txt weight={500} color={active ? selection.text : theme.foreground} align="center">
                {option.label}
              </Txt>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

type PickerSheetProps<T> = {
  visible: boolean;
  title: string;
  options: PickerOption<T>[];
  selected: T | null;
  onSelect: (value: T) => void;
  onClose: () => void;
  /** 1 renders a list; more renders a grid of short labels. */
  columns?: number;
  /** Shows a search field when given. */
  searchPlaceholder?: string;
  emptyText?: string;
};

/** Option list in its own sheet: the app's replacement for a native select. */
export function PickerSheet<T extends string | number>({
  visible,
  title,
  options,
  selected,
  onSelect,
  onClose,
  columns = 1,
  searchPlaceholder,
  emptyText = 'لا توجد نتائج',
}: PickerSheetProps<T>) {
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const needle = query.trim();
  const matches = needle ? options.filter((option) => option.label.includes(needle)) : options;

  const close = () => {
    setQuery('');
    onClose();
  };
  const choose = (value: T) => {
    onSelect(value);
    close();
  };

  return (
    <BottomSheet visible={visible} onClose={close} maxHeightRatio={0.75}>
      <SheetHeader title={title} onClose={close}>
        {searchPlaceholder ? (
          <View style={styles.search}>
            <SearchField value={query} onChangeText={setQuery} placeholder={searchPlaceholder} />
          </View>
        ) : null}
      </SheetHeader>
      <SheetBody>
        {matches.length === 0 ? (
          <Txt color={theme.fgMuted} align="center" style={styles.empty}>
            {emptyText}
          </Txt>
        ) : columns > 1 ? (
          <OptionGrid
            options={matches as { value: number; label: string }[]}
            selected={selected as number | null}
            columns={columns}
            onSelect={(value) => choose(value as T)}
          />
        ) : (
          <View style={styles.list}>
            {matches.map((option) => {
              const active = option.value === selected;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => choose(option.value)}
                  style={({ pressed }) => [
                    styles.option,
                    {
                      backgroundColor: active || pressed ? theme.subtle : theme.background,
                      borderColor: active ? theme.ring : theme.border,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  testID={`option-${option.value}`}>
                  <View style={styles.fill}>
                    <Txt weight={active ? 600 : 500}>{option.label}</Txt>
                    {option.hint ? (
                      <Txt variant="bodyXs" color={theme.fgMuted}>
                        {option.hint}
                      </Txt>
                    ) : null}
                  </View>
                  {active ? <Icon name="check" size={18} /> : null}
                </Pressable>
              );
            })}
          </View>
        )}
      </SheetBody>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  search: {
    marginTop: 12,
  },
  fill: {
    flex: 1,
  },
  list: {
    gap: 8,
  },
  option: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    margin: -4,
  },
  cell: {
    padding: 4,
  },
  cellBox: {
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  empty: {
    paddingVertical: 24,
  },
});
