export type PlayerTeam = "red" | "blue" | "spec";

export type AnnouncementType = "info" | "success" | "warning" | "error";

export interface AnnouncementOptions {
  color?: string;
  bold?: boolean;
  type?: AnnouncementType;
  line?: boolean;
}
