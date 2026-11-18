const { contextBridge } = require("electron");

contextBridge.exposeInMainWorld("horseDesktop", {
  platform: process.platform,
  isDesktop: true,
});
