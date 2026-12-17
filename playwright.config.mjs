export default {
  testMatch: "**/chat.spec.mjs",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:3167",
    launchOptions: { channel: "chromium" },
  },
  webServer: {
    command: "node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3167",
    url: "http://127.0.0.1:3167",
  },
};
