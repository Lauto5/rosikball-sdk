export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Vec2 {
  x: number;
  z: number;
}

export interface PlayerLook {
  pattern: string;
  color?: string | null;
  color2?: string | null;
  avatar?: string | null;
  avatarBorder?: string | null;
}

export interface CardLine {
  text: string;
  color?: string | null;
  bold?: boolean;
}

export interface BadgeIconPath {
  d: string;
  fill?: string;
  stroke?: string;
  width?: number;
}

export interface BadgeIcon {
  view?: [number, number, number, number];
  paths: Array<BadgeIconPath | string>;
}

export interface BadgeTime {
  seconds: number;
  mode?: "down" | "up";
}

export interface PlayerBadge {
  text?: string;
  icon?: BadgeIcon;
  time?: BadgeTime;
  color?: string;
  bold?: boolean;
  size?: number;
  title?: string;
}

export interface PlayerSuspension {
  team: "red" | "blue";
  seconds: number;
}

export interface Suspension {
  id: string;
  team: "red" | "blue";
  seconds: number;
}

export interface Player {
  id: string;
  name: string;
  team: string;

  avatar: string | null;
  admin: boolean;
  bot: boolean;

  color: string | null;
  look: PlayerLook | null;
  card: CardLine[] | null;
  badges: PlayerBadge[] | null;

  suspended: PlayerSuspension | null;

  verified: boolean;
  /** Account id, null for guests. Sensitive identity: never log. */
  account: string | null;
  /** Browser key, null when unavailable. Sensitive: never log. */
  auth: string | null;
  /** Opaque connection id, never a network address. Sensitive: never log. */
  conn: string | null;

  input: number;
  country: string | null;
  platform: "web" | "app-android" | "app-ios" | null;

  afk: boolean;
  watchingAd: boolean;
  captain: "red" | "blue" | null;
  roomAdmin: boolean;

  position: Vec3 | null;

  botPos?: string;
  botLevel?: number;
  botBrain?: string;

  /** @deprecated Legacy alias for `roomAdmin`. */
  owner: boolean;
}
