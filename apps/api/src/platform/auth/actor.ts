export interface ActorIdentity {
  id: string;
  issuer: string;
  subject: string;
  email: string | null;
  name: string | null;
}

export interface RequestWithActor {
  method: string;
  url: string;
  headers: Record<string, string | string[] | undefined>;
  params: Record<string, string | undefined>;
  id: string;
  user?: ActorIdentity;
  workspaceRole?: "OWNER" | "EDITOR" | "VIEWER";
}
