import React from 'react';
import { Text, TextInput, StyleSheet } from 'react-native';

// React Native custom fonts don't synthesize weights — each weight is its own
// family. This patches <Text>/<TextInput> so the whole app uses Space Grotesk
// with the RIGHT weight family based on the fontWeight in style, without editing
// every component. Any explicitly-set custom font (e.g. the Audiowide logo) is
// left untouched.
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
        // Our family first, then the caller's style, then strip fontWeight so it
        // can't override the resolved family with a synthetic (missing) weight.
        style: [{ fontFamily: family }, props?.style, { fontWeight: undefined }],
      });
    } catch {
      // Never let font styling break rendering.
      return original.call(this, props, ref);
    }
  };
}

// Apply the global default font. Call once at app startup.
export function applyGlobalFont() {
  patch(Text);
  patch(TextInput);
}
