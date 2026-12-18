import { CameraView, useCameraPermissions } from 'expo-camera';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Txt } from '@/components/ui/txt';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type QrScannerProps = {
  /** Called once with the text of the first QR code seen. */
  onScanned: (value: string) => void;
  onUseLink: () => void;
};

/** A viewfinder that turns on the camera only when asked to. */
export function QrScanner({ onScanned, onUseLink }: QrScannerProps) {
  const theme = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [active, setActive] = useState(false);
  const [denied, setDenied] = useState(false);

  const start = async () => {
    const result = permission?.granted ? permission : await requestPermission();
    setDenied(!result.granted);
    setActive(result.granted);
  };

  return (
    <View style={styles.wrap}>
      {denied ? (
        <Banner
          icon="circleAlert"
          tone="danger"
          title="لا يمكن مسح الرمز"
          text="اسمح للتطبيق باستعمال الكاميرا من إعدادات الهاتف، أو أدخل الرابط يدويًا."
          action="الإعدادات"
          onAction={() => void Linking.openSettings()}
        />
      ) : null}
      <View
        style={[
          styles.viewport,
          { backgroundColor: theme.subtle, borderColor: theme.borderStrong },
          active && styles.viewportActive,
        ]}>
        {active ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={({ data }) => {
              setActive(false);
              onScanned(data);
            }}
          />
        ) : (
          <View style={styles.idle}>
            <Icon name="qr" size={44} color={theme.fgMuted} strokeWidth={1.5} />
            <Txt variant="bodySm" color={theme.fgMuted} align="center">
              {denied ? 'لم تُمنح الكاميرا الإذن' : 'تحتاج الكاميرا إلى إذنك'}
            </Txt>
          </View>
        )}
      </View>
      <Button
        label={active ? 'إيقاف الكاميرا' : 'تفعيل الكاميرا'}
        size="lg"
        onPress={active ? () => setActive(false) : start}
        testID="qr-toggle"
      />
      <Button label="إدخال الرابط بدلًا من ذلك" icon="link" variant="ghost" size="lg" onPress={onUseLink} testID="use-link" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 12,
  },
  viewport: {
    height: 280,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    overflow: 'hidden',
  },
  viewportActive: {
    borderStyle: 'solid',
  },
  idle: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
});
