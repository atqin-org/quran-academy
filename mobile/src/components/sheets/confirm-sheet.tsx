import { BottomSheet, SheetBody, SheetFooter, SheetHeader } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Txt } from '@/components/ui/txt';
import { useTheme } from '@/theme/use-theme';

type ConfirmSheetProps = {
  visible: boolean;
  title: string;
  subtitle?: string;
  text: string;
  confirm: string;
  cancel?: string;
  /** Red confirm button. */
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  testID?: string;
};

/** Asks before something that cannot be undone. */
export function ConfirmSheet({
  visible,
  title,
  subtitle,
  text,
  confirm,
  cancel = 'إلغاء',
  danger = true,
  loading = false,
  onConfirm,
  onClose,
  testID,
}: ConfirmSheetProps) {
  const theme = useTheme();
  return (
    <BottomSheet visible={visible} onClose={onClose} dialogWidth={420}>
      <SheetHeader title={title} subtitle={subtitle} onClose={onClose} />
      <SheetBody>
        <Txt color={theme.fgSecondary}>{text}</Txt>
      </SheetBody>
      <SheetFooter>
        <Button
          label={confirm}
          variant={danger ? 'danger' : 'primary'}
          size="lg"
          loading={loading}
          onPress={onConfirm}
          testID={testID}
        />
        <Button label={cancel} variant="secondary" size="lg" disabled={loading} onPress={onClose} testID={testID && `${testID}-cancel`} />
      </SheetFooter>
    </BottomSheet>
  );
}
