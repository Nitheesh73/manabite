import type { ExpoConfig } from 'expo/config';

// APP_VARIANT: development | preview | production (set per EAS build profile).
const variant = (process.env.APP_VARIANT ?? 'development') as 'development' | 'preview' | 'production';
const suffix = variant === 'production' ? '' : `.${variant === 'preview' ? 'preview' : 'dev'}`;
const nameSuffix = variant === 'production' ? '' : variant === 'preview' ? ' (Preview)' : ' (Dev)';
// Placeholder identifiers; confirm final IDs before first store submission.
const BUNDLE_ID = process.env.MANABITE_BUNDLE_ID ?? 'app.manabite.mobile';

const config: ExpoConfig = {
  name: `ManaBite${nameSuffix}`,
  slug: 'manabite',
  owner: 'nitheesh73',
  scheme: variant === 'production' ? 'manabite' : `manabite${suffix.replace('.', '-')}`,
  version: '0.1.0',
  orientation: 'default', // rotate freely: landscape phones, folds, tablets
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: `${BUNDLE_ID}${suffix}`,
    supportsTablet: true,
    usesAppleSignIn: true,
    config: { usesNonExemptEncryption: false },
    infoPlist: {
      NSLocationWhenInUseUsageDescription:
        'ManaBite uses your location only while the app is open, to suggest your city and sort saved restaurants by distance. You can always pick a city manually.',
      NSPhotoLibraryUsageDescription: 'Choose food photos to attach to restaurants, dishes, reviews and chat.',
      NSCameraUsageDescription: 'Take food photos to attach to restaurants, dishes, reviews and chat.',
    },
  },
  android: {
    package: `${BUNDLE_ID}${suffix}`.replace(/-/g, '_'),
    adaptiveIcon: {
      backgroundColor: '#FBF5EA',
      foregroundImage: './assets/android-icon-foreground.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    permissions: ['ACCESS_COARSE_LOCATION', 'CAMERA', 'POST_NOTIFICATIONS'],
    blockedPermissions: [
      'android.permission.ACCESS_BACKGROUND_LOCATION',
      'android.permission.ACCESS_FINE_LOCATION', // approximate location is enough for city suggestion and sorting
      'android.permission.RECORD_AUDIO',
      'com.google.android.gms.permission.AD_ID',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      ...(variant === 'development' ? [] : ['android.permission.SYSTEM_ALERT_WINDOW']),
    ],
    predictiveBackGestureEnabled: true,
  },
  web: { favicon: './assets/favicon.png' },
  plugins: [
    'expo-router',
    'expo-status-bar',
    'expo-sqlite',
    'expo-secure-store',
    'expo-image',
    'expo-localization',
    'expo-web-browser',
    'expo-font',
    'expo-sharing',
    'expo-notifications',
    ['expo-build-properties', { ios: { deploymentTarget: '18.0' } }], // expo-maps needs iOS 18+
    'expo-apple-authentication',
    [
      'expo-splash-screen',
      {
        image: './assets/splash-icon.png',
        imageWidth: 160,
        resizeMode: 'contain',
        backgroundColor: '#FBF5EA',
        dark: { image: './assets/splash-icon.png', backgroundColor: '#17120F' },
      },
    ],
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'ManaBite uses your location only while the app is open, to suggest your city and sort saved restaurants by distance.',
        isAndroidBackgroundLocationEnabled: false,
        isIosBackgroundLocationEnabled: false,
      },
    ],
    ['expo-contacts', { contactsPermission: 'Pick friends from your contacts to text them a ManaBite invite. Contacts stay on your phone and are never uploaded.' }],
    [
      'expo-image-picker',
      {
        photosPermission: 'Choose food photos to attach to restaurants, dishes, reviews and chat.',
        cameraPermission: 'Take food photos to attach to restaurants, dishes, reviews and chat.',
        microphonePermission: false,
      },
    ],
  ],
  experiments: { typedRoutes: true },
  extra: { variant, eas: { projectId: process.env.EAS_PROJECT_ID ?? '80c6048d-2a7a-48bf-9871-7c4876ad4e78' } },
};

export default config;
