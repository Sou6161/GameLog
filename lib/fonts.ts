import React from 'react';
import { Text, TextInput, StyleSheet } from 'react-native';

// RN fonts don't synthesize weights, so map fontWeight to the matching Space Grotesk family app-wide (custom fonts untouched).
const FAMILY_BY_WEIGHT: Record<string, string> = {
  '100': 'SpaceGrotesk_300Light',
  '200': 'SpaceGrotesk_300Light',
  '300': 'SpaceGrotesk_300Light',
  '400': 'SpaceGrotesk_400Regular',
  normal: 'SpaceGrotesk_400Regular',
  '500': 'SpaceGrotesk_500Medium',
  '600': 'SpaceGrotesk_600SemiBold',
  '700': 'SpaceGrotesk_700Bold',
  '800': 'SpaceGrotesk_700Bold',
  '900': 'SpaceGrotesk_700Bold',
  bold: 'SpaceGrotesk_700Bold',
};

function patch(Component: any) {
  if (!Component || Component.__fontPatched || typeof Component.render !== 'function') return;
  const original = Component.render;
  Component.__fontPatched = true;
  Component.render = function (props: any, ref: any) {
    try {
      const flat = StyleSheet.flatten(props?.style) || {};
      const explicit =
        flat.fontFamily && !String(flat.fontFamily).startsWith('SpaceGrotesk')
          ? flat.fontFamily
          : null;
      const family =
        explicit || FAMILY_BY_WEIGHT[String(flat.fontWeight ?? '400')] || 'SpaceGrotesk_400Regular';
      const element = original.call(this, props, ref);
      return React.cloneElement(element, {
        // Strip fontWeight so it can't override the resolved family with a missing synthetic weight.
        style: [{ fontFamily: family }, props?.style, { fontWeight: undefined }],
      });
    } catch {
      // Never let font styling break rendering.
      return original.call(this, props, ref);
    }
  };
}

export function applyGlobalFont() {
  patch(Text);
  patch(TextInput);
}
