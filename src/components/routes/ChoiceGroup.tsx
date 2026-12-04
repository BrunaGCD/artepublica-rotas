import { JSX, useState } from 'react';

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { magenta } from '@utils';

type ChoiceGroupProps<Value extends string> = {
  groupLabel: string; // o que se está escolhendo, lido pelo leitor de tela
  options: { value: Value; label: string }[];
  selected: Value;
  onChange: (value: Value) => void;
};

// Escolha de uma opção só (modo, tipo de roteiro), com Tab entre as opções e Enter ou Espaço para escolher.
function ChoiceGroup<Value extends string>({
  groupLabel,
  options,
  selected,
  onChange,
}: ChoiceGroupProps<Value>): JSX.Element {
  const [focusedValue, setFocusedValue] = useState<Value | null>(null); // opção com o foco do teclado

  return (
    <View role='radiogroup' aria-label={groupLabel} style={styles.group}>
      {options.map((option) => {
        const isSelected = option.value === selected;
        return (
          <Pressable
            key={option.value}
            role='radio'
            aria-checked={isSelected}
            aria-label={option.label}
            onPress={() => onChange(option.value)}
            onFocus={() => setFocusedValue(option.value)}
            onBlur={() => setFocusedValue(null)}
            style={[styles.option, isSelected && styles.selected, focusedValue === option.value && styles.focused]}
          >
            <Text style={[styles.label, isSelected && styles.selectedLabel]}>
              {isSelected ? `● ${option.label}` : `○ ${option.label}`}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  option: {
    borderWidth: 2,
    borderColor: magenta,
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: '#FFFFFF',
  },
  selected: {
    backgroundColor: magenta,
  },
  focused: {
    borderColor: '#000000',
    borderWidth: 3,
  },
  label: {
    color: magenta,
  },
  selectedLabel: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
});

export default ChoiceGroup;
