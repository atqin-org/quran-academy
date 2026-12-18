import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/input';

type NoteFieldProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
};

/** A note most records do without, so it stays behind a button until asked for. */
export function NoteField({ value, onChange, placeholder }: NoteFieldProps) {
  const [open, setOpen] = useState(value !== '');
  if (!open) {
    return (
      <Button label="إضافة ملاحظة" icon="plus" variant="ghost" onPress={() => setOpen(true)} style={styles.button} testID="add-note" />
    );
  }
  return (
    <Field
      label="ملاحظات المعلم"
      helper="اختياري"
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      maxLength={1000}
      multiline
      testID="note-input"
    />
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: 'flex-start',
  },
});
