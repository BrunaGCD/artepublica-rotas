import { JSX } from 'react';

import { StyleSheet, Text } from 'react-native';

type MessageBoxProps = {
  kind: 'error' | 'success' | 'info';
  text: string;
};

// Mensagem de erro, de sucesso ou de espera, anunciada pelo leitor de tela.
function MessageBox({ kind, text }: MessageBoxProps): JSX.Element {
  return (
    <Text role={kind === 'error' ? 'alert' : 'status'} style={[styles.box, styles[kind]]}>
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  box: {
    padding: 12,
    borderRadius: 6,
    borderWidth: 1,
  },
  error: {
    backgroundColor: '#FDECEC',
    borderColor: '#EA4949',
    color: '#8A1C1C',
  },
  success: {
    backgroundColor: '#EAF7EC',
    borderColor: '#60D06C',
    color: '#1E5E28',
  },
  info: {
    backgroundColor: '#F2F2F2',
    borderColor: '#CCCCCC',
    color: '#333333',
  },
});

export default MessageBox;
