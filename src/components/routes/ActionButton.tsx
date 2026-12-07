import { JSX } from 'react';

import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text } from 'react-native';

import { branco, magenta, rosa, useTheme } from '@utils';

import { IconName } from './texts';

type ActionButtonProps = {
  label: string;
  onPress: () => void;
  icon?: IconName;
  disabled?: boolean;
  variant?: 'main' | 'light'; // main é a ação principal (magenta cheio), light é o botão rosa do resto do site
};

// Botão das telas de roteiro, no mesmo jeito do botão do site: rosa com borda magenta, ou magenta cheio.
function ActionButton({ label, onPress, icon, disabled, variant = 'main' }: ActionButtonProps): JSX.Element {
  const { theme } = useTheme();
  const isMain = variant === 'main';

  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        isMain ? styles.main : styles.light,
        pressed && (isMain ? styles.light : styles.main), // ao apertar, as cores se invertem, como no site
        disabled && styles.disabled,
      ]}
    >
      {({ pressed }) => {
        const filled = isMain !== pressed; // magenta cheio: principal solto ou rosa apertado
        const color = filled ? branco : magenta;
        return (
          <>
            {icon && <MaterialIcons name={icon} size={18} color={color} />}
            <Text style={[styles.label, { color, fontFamily: theme.button.font.fontFamily }]}>{label}</Text>
          </>
        );
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: magenta,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignSelf: 'flex-start',
  },
  main: {
    backgroundColor: magenta,
  },
  light: {
    backgroundColor: rosa,
  },
  disabled: {
    opacity: 0.4, // apagado, mas com as mesmas cores
  },
  label: {
    fontWeight: '600',
  },
});

export default ActionButton;
