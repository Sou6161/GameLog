import 'dotenv/config';

export default {
  expo: {
    name: "GameLog",
    slug: "gamelog",
    version: "1.0.0",
    // "default" lets us lock portrait at runtime and unlock landscape only for fullscreen video.
    orientation: "default",
    icon: "./assets/images/Gamelog App logo.png",
    scheme: "myapp",
    userInterfaceStyle: "automatic",
    backgroundColor: "#0A0E13",
    newArchEnabled: true,
    ios: {
      supportsTablet: true
    },
    web: {
      bundler: "metro",
      output: "single",
      favicon: "./assets/images/Gamelog App logo.png"
    },
    plugins: ["expo-router", "expo-font", "expo-web-browser"],
    experiments: {
      typedRoutes: true
    },
    extra: {
      router: {},
      eas: {
        projectId: "d3e2232d-e04d-441c-aa47-0f0d722376da"
      },
      // No API credentials here: EXPO_PUBLIC_* values are compiled into the app
      // and readable by anyone. IGDB, Twitch and Steam keys live on the backend.
    },
    android: {
      package: "com.sourabh6161.gamelog"
    }
  }
};
