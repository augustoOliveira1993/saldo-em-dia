import { SetMetadata } from "@nestjs/common";

export type WorkspaceRole = "OWNER" | "EDITOR" | "VIEWER";
export const WORKSPACE_ROLES = "workspace_roles";

export const WorkspaceRoles = (...roles: WorkspaceRole[]) => SetMetadata(WORKSPACE_ROLES, roles);
