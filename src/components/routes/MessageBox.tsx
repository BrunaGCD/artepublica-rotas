import { JSX } from 'react';

import { MaterialIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { Text } from '@base-components';
import { branco, magenta, rosa, verde, verde4, vermelho, vermelho2 } from '@utils';

import { IconName } from './texts';

type MessageBoxProps = {
  kind: 'error' | 'success' | 'info';
  text: string;
};

const looks: Record<MessageBoxProps['kind'], { icon: IconName; color: string; borderColor: string }> = {
  error: { icon: 'error-outline', color: vermelho2, borderColor: vermelho },
  success: { icon: 'check-circle', color: verde4, borderColor: verde },
  info: { icon: 'timer', color: magenta, borderColor: rosa }, // espera: carregando, calculando
};

// Mensagem de erro, de sucesso ou de espera, com o ícone e a cor de cada tipo.
function MessageBox({ kind, text }: MessageBoxProps): JSX.Element {
  const look = looks[kind];

  return (
    <View style={[styles.box, { borderColor: look.borderColor }, kind === 'info' && styles.info]}>
      <MaterialIcons name={look.icon} size={20} color={look.color} />
      <Text style={[styles.text, { color: look.color }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    backgroundColor: branco,
  },
  info: {
    backgroundColor: rosa,
  },
  text: {
    flexShrink: 1,
  },
});

export default MessageBox;
