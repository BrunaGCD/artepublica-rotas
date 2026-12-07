import { JSX } from 'react';

import { Pressable, StyleSheet, Text } from 'react-native';

import { magenta } from '@utils';

type ActionButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'main' | 'light'; // light para botões pequenos de lista, como subir e descer
};

// Botão das telas de roteiro: cheio para a ação principal, claro para as ações pequenas.
function ActionButton({ label, onPress, disabled, variant = 'main' }: ActionButtonProps): JSX.Element {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === 'light' && styles.light,
        pressed && styles.pressed,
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
