import React, { JSX } from 'react';

import Head from 'expo-router/head';
import { StyleSheet, View } from 'react-native';

import { RouteAssembly as RouteAssemblyPage } from '@pages';

function RouteAssembly(): JSX.Element {
  return (
    <>
      <Head>
        <title>Arte Pública - Montar roteiro</title>
      </Head>
      <View style={styles.container}>
        <RouteAssemblyPage />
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

export default RouteAssembly;
