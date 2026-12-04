import { JSX, useState } from 'react';

import { Pressable, StyleSheet, Text } from 'react-native';

import { magenta } from '@utils';

type ActionButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'main' | 'light'; // light para botões pequenos de lista, como subir e descer
  accessibilityLabel?: string; // texto mais completo para o leitor de tela, quando o rótulo é curto
};

// Botão que funciona com o teclado (Tab até ele, Enter ou Espaço) e mostra onde está o foco.
function ActionButton({
  label,
  onPress,
  disabled,
  variant = 'main',
  accessibilityLabel,
}: ActionButtonProps): JSX.Element {
  const [focused, setFocused] = useState(false); // borda grossa quando o teclado está no botão

  return (
    <Pressable
      role='button'
      aria-label={accessibilityLabel ?? label}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.button,
        variant === 'light' && styles.light,
        pressed && styles.pressed,
        focused && styles.focused,
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.label, variant === 'light' && styles.lightLabel, disabled && styles.disabledLabel]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderWidth: 2,
    borderColor: magenta,
    borderRadius: 8,
    backgroundColor: magenta,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignSelf: 'flex-start',
  },
  light: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  pressed: {
    opacity: 0.7,
  },
  focused: {
    borderColor: '#000000',
    borderWidth: 3,
  },
  disabled: {
    backgroundColor: '#DDDDDD',
    borderColor: '#BBBBBB',
  },
  label: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  lightLabel: {
    color: magenta,
  },
  disabledLabel: {
    color: '#666666',
  },
});

export default ActionButton;
