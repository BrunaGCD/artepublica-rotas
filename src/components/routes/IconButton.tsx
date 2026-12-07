import { JSX } from 'react';

import { MaterialIcons } from '@expo/vector-icons';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { branco, magenta, rosa } from '@utils';

import { IconName } from './texts';

type IconButtonProps = {
  icon: IconName;
  hint: string; // o nome do botão, que aparece ao parar o mouse em cima
  onPress: () => void;
  disabled?: boolean;
};

// Botão pequeno só com ícone, para subir, descer e tirar uma obra da lista.
function IconButton({ icon, hint, onPress, disabled }: IconButtonProps): JSX.Element {
  function showHintOnMouse(node: View | null) {
    if (node && Platform.OS === 'web') (node as unknown as HTMLElement).title = hint; // o React Native Web não repassa o title
  }

  return (
    <Pressable
      ref={showHintOnMouse}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed, disabled && styles.disabled]}
    >
      {({ pressed }) => <MaterialIcons name={icon} size={20} color={pressed ? branco : magenta} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: magenta,
    borderRadius: 8,
    backgroundColor: rosa,
  },
  pressed: {
    backgroundColor: magenta, // ao apertar, as cores se invertem, como no botão do site
  },
  disabled: {
    opacity: 0.3,
  },
});

export default IconButton;
