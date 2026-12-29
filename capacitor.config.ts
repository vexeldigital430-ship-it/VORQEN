import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.vorqen.app",
  appName: "VORQEN",
  webDir: "out",
  server: {
    url: "https://vorqen-vexel23.vercel.app",
    cleartext: false
  },
  android: {
    allowMixedContent: false
  }
};

export default config;
