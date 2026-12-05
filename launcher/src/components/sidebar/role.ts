import type { LauncherUser } from "../../stores/auth-store";

export type RoleType = "player" | "staff" | "admin";

export type RoleMeta = {
  label: string;
  color: string;
};

export const ROLE_META: Record<RoleType, RoleMeta> = {
  player: { label: "Sorcerer", color: "var(--color-role-player)" },
  staff: { label: "Staff", color: "var(--color-role-staff)" },
  admin: { label: "Admin", color: "var(--color-role-admin)" },
};

export function mapRole(role: LauncherUser["role"] | undefined): RoleType {
  switch (role) {
    case "STAFF":
      return "staff";
    case "ADMIN":
      return "admin";
    case "PLAYER":
    default:
      return "player";
  }
}
