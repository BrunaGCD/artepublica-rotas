import { JSX } from 'react';

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { magenta } from '@utils';

type ChoiceGroupProps<Value extends string> = {
  options: { value: Value; label: string }[];
  selected: Value;
  onChange: (value: Value) => void;
};

// Escolha de uma opção só (modo, tipo de roteiro): a escolhida fica cheia e com a bolinha marcada.
function ChoiceGroup<Value extends string>({ options, selected, onChange }: ChoiceGroupProps<Value>): JSX.Element {
  return (
    <View style={styles.group}>
      {options.map((option) => {
        const isSelected = option.value === selected;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            style={[styles.option, isSelected && styles.selected]}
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
  label: {
    color: magenta,
  },
  selectedLabel: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
});

export default ChoiceGroup;
