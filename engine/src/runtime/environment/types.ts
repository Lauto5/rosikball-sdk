import type { RosikHostApi } from "../host/host.types.js";

export interface HeadlessLocation {
  href: string;
  origin: string;
  protocol: string;
  host: string;
  hostname: string;
  port: string;
  pathname: string;
  search: string;
  hash: string;
  assign(url: string): void;
  replace(url: string): void;
  reload(): void;
  toString(): string;
}

export interface HeadlessWindow {
  RosikRoom?: RosikHostApi;
  document: unknown;
  location: HeadlessLocation;
  navigator: Record<string, unknown>;
  [key: string]: unknown;
}

export interface HeadlessEnvironmentOptions {
  headless?: boolean;
  origin?: string;
  pathname?: string;
  search?: string;
}

export interface HeadlessEnvironment {
  createWindow(): HeadlessWindow;
  destroy(): Promise<void>;
}

export interface DestroyableEnvironment extends HeadlessEnvironment {
  readonly window: HeadlessWindow | null;
}
