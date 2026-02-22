import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.yourcompany.arte",
  appName: "ARTE",
  webDir: "dist",
  server: {
    androidScheme: "https",
    allowNavigation: [
      "localhost",
      "127.0.0.1",
      "*.onrender.com",
      "*.arte.example.com",
      "*.app.arte.example.com",
    ],
  },
};

export default config;
