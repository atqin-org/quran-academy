import { useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View, type TextInputProps, type TextStyle } from 'react-native';

import { fonts, radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { Icon, type IconName } from './icon';
import { Txt } from './txt';

const WEB_RESET = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null;

/** Borderless Arabic text field; the surrounding box provides the chrome. */
export function Input({ style, multiline, ...rest }: TextInputProps) {
  const theme = useTheme();
  return (
    <TextInput
      placeholderTextColor={theme.fgSubtle}
      {...rest}
      multiline={multiline}
      style={[
        {
          flex: 1,
          fontFamily: fonts.plex[400],
          fontSize: 16,
          lineHeight: 24,
          color: theme.foreground,
          padding: 0,
          writingDirection: 'rtl',
          textAlignVertical: multiline ? 'top' : 'center',
        },
        WEB_RESET,
        style,
      ]}
    />
  );
}

type FieldShellProps = {
  label?: string;
  /** Under the field. Replaced by `error` when there is one. */
  helper?: string;
  error?: string | null;
  children: ReactNode;
};

/** Label above, helper or error below. */
export function FieldShell({ label, helper, error, children }: FieldShellProps) {
  const theme = useTheme();
  return (
    <View style={styles.shell}>
      {label ? (
        <Txt variant="bodyMd" weight={500}>
          {label}
        </Txt>
      ) : null}
      {children}
      {error ? (
        <Txt variant="bodyXs" color={theme.dangerFg}>
          {error}
        </Txt>
      ) : helper ? (
        <Txt variant="bodyXs" color={theme.fgMuted}>
          {helper}
        </Txt>
      ) : null}
    </View>
  );
}

type FieldProps = TextInputProps & {
  label?: string;
  helper?: string;
  error?: string | null;
  icon?: IconName;
  /** Drawn at the trailing edge, e.g. a reveal button. */
  accessory?: ReactNode;
  /** Text after the value, e.g. a currency. */
  suffix?: string;
};

export function Field({ label, helper, error, icon, accessory, suffix, editable = true, multiline, ...input }: FieldProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <FieldShell label={label} helper={helper} error={error}>
      <View
        style={[
          styles.box,
          multiline && styles.multiline,
          {
            backgroundColor: editable ? theme.background : theme.disabled,
            borderColor: error ? theme.danger : focused ? theme.ring : theme.border,
          },
        ]}>
        {icon ? <Icon name={icon} size={20} color={theme.fgMuted} /> : null}
        <Input
          {...input}
          multiline={multiline}
          editable={editable}
          accessibilityLabel={input.accessibilityLabel ?? label}
          onFocus={(event) => {
            setFocused(true);
            input.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            input.onBlur?.(event);
          }}
        />
        {suffix ? (
          <Txt variant="bodyMd" color={theme.fgMuted}>
            {suffix}
          </Txt>
        ) : null}
        {accessory}
        {error && !accessory ? <Icon name="circleAlert" size={20} color={theme.danger} /> : null}
      </View>
    </FieldShell>
  );
}

type SelectFieldProps = {
  label?: string;
  helper?: string;
  error?: string | null;
  value: string | null;
  placeholder?: string;
  disabled?: boolean;
  onPress: () => void;
  icon?: IconName;
  testID?: string;
};

/** Looks like a field and opens a `PickerSheet`. */
export function SelectField({
  label,
  helper,
  error,
  value,
  placeholder = 'اختر',
  disabled = false,
  onPress,
  icon = 'chevronDown',
  testID,
}: SelectFieldProps) {
  const theme = useTheme();
  return (
    <FieldShell label={label} helper={helper} error={error}>
      <Pressable
        onPress={onPress}
        disabled={disabled}
        style={[
          styles.box,
          {
            backgroundColor: disabled ? theme.disabled : theme.background,
            borderColor: error ? theme.danger : theme.border,
          },
        ]}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        accessibilityLabel={label ? `${label}${value ? `، ${value}` : ''}` : undefined}
        testID={testID}>
        <Txt
          variant="bodyLg"
          lh={24}
          color={disabled ? theme.disabledForeground : value ? theme.foreground : theme.fgSubtle}
          numberOfLines={1}
          style={styles.fill}>
          {value ?? placeholder}
        </Txt>
        <Icon name={icon} size={20} color={disabled ? theme.disabledForeground : theme.fgMuted} />
      </Pressable>
    </FieldShell>
  );
}

type SearchFieldProps = {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  testID?: string;
};

export function SearchField({ value, onChangeText, placeholder, testID }: SearchFieldProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View
      style={[
        styles.search,
        {
          backgroundColor: focused || value ? theme.background : theme.subtle,
          borderColor: focused ? theme.ring : value ? theme.border : 'transparent',
        },
      ]}>
      <Icon name="search" size={20} color={theme.fgMuted} />
      <Input
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        autoCorrect={false}
        returnKeyType="search"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityLabel={placeholder}
        testID={testID}
      />
      {value ? (
        <Pressable
          onPress={() => onChangeText('')}
          hitSlop={12}
          style={[styles.clear, { backgroundColor: theme.subtle }]}
          accessibilityRole="button"
          accessibilityLabel="مسح البحث">
          <Icon name="x" size={14} color={theme.fgMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    gap: 6,
  },
  fill: {
    flex: 1,
  },
  box: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  multiline: {
    minHeight: 96,
    alignItems: 'stretch',
    paddingVertical: 12,
  },
  search: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  clear: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
