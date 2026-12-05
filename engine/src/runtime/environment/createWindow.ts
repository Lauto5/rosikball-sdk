import { HeadlessEnvironment, type HeadlessEnvironmentConfig } from "./HeadlessEnvironment.js";
import type { HeadlessWindow } from "./types.js";

export function createWindow(config: HeadlessEnvironmentConfig = {}): {
  environment: HeadlessEnvironment;
  window: HeadlessWindow;
} {
  const environment = new HeadlessEnvironment(config);
  const window = environment.createWindow();
  return { environment, window };
}
