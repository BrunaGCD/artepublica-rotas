import React, { JSX } from 'react';

import Head from 'expo-router/head';
import { StyleSheet, View } from 'react-native';

import { RouteUse } from '@pages';

function Routes(): JSX.Element {
  return (
    <>
      <Head>
        <title>Arte Pública - Roteiros</title>
      </Head>
      <View style={styles.container}>
        <RouteUse />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    height: '100%',
  },
});

export default Routes;
