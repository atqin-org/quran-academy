import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

import { Button } from './button';
import { Icon, type IconName } from './icon';
import { Txt } from './txt';

type StateViewProps = {
  icon: IconName;
  title: string;
  /** Says what happens next. */
  text?: string;
  action?: string;
  onAction?: () => void;
  testID?: string;
};

/** Empty, offline and error states: an icon, a sentence and a way out. */
export function StateView({ icon, title, text, action, onAction, testID }: StateViewProps) {
  const theme = useTheme();
  return (
    <View style={styles.wrap} testID={testID}>
      <View style={[styles.icon, { backgroundColor: theme.subtleStrong }]}>
        <Icon name={icon} size={26} color={theme.fgSecondary} />
      </View>
      <Txt variant="h4" align="center">
        {title}
      </Txt>
      {text ? (
        <Txt color={theme.fgMuted} align="center" style={styles.text}>
          {text}
        </Txt>
      ) : null}
      {action && onAction ? (
        <Button label={action} onPress={onAction} variant="outline" style={styles.button} testID="state-action" />
      ) : null}
    </View>
  );
}

/** A list that could not be loaded. */
export function LoadError({ title, message, onRetry }: { title: string; message: string | null; onRetry: () => void }) {
  return (
    <StateView
      icon="refresh"
      title={title}
      text={message ?? 'تحقّق من اتصالك ثم أعد المحاولة.'}
      action="إعادة المحاولة"
      onAction={onRetry}
      testID="load-error"
    />
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  icon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  text: {
    maxWidth: 320,
    marginTop: 4,
  },
  button: {
    marginTop: 20,
  },
});
