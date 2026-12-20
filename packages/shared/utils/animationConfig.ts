import { Platform } from 'react-native';

// Native Animated's native driver is unavailable in React Native Web.
// Keep native animations on iOS/Android and use the JS driver in browsers.
export const ANIMATED_USE_NATIVE_DRIVER = Platform.OS !== 'web';
