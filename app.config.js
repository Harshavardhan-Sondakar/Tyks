import 'dotenv/config';

export default {
  expo: {
    name: "TicketFlow",
    slug: "ticketflow",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/images/icon.png",
    scheme: "ticketflow",
    userInterfaceStyle: "automatic",
    splash: {
      image: "./assets/images/splash-icon.png",
      resizeMode: "contain",
      backgroundColor: "#ffffff"
    },
    ios: {
      supportsTablet: true,
      bundleIdentifier: "com.ticketflow.app"
    },
    android: {
      adaptiveIcon: {
        foregroundImage: "./assets/images/android-icon-foreground.png",
        backgroundImage: "./assets/images/android-icon-background.png",
        monochromeImage: "./assets/images/android-icon-monochrome.png"
      },
      package: "com.ticketflow.app"
    },
    web: {
      bundler: "metro",
      output: "single",
      favicon: "./assets/images/favicon.png"
    },
    sdkVersion: "54.0.0",
    platforms: ["ios", "android", "web"],
    runtimeVersion: {
      policy: "sdkVersion"
    },
    owner: "ticketflow",
    extra: {
      eas: {
        projectId: ""
      },
      apiUrl: process.env.EXPO_PUBLIC_DOMAIN
    }
  }
};
