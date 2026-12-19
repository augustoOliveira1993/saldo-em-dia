import type { Session } from "@saldo/contracts";

export const workspaceRoleLabel: Record<Session["workspaces"][number]["role"], string> = {
  OWNER: "Proprietário",
  EDITOR: "Editor",
  VIEWER: "Leitor",
};
