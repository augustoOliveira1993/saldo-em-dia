export function workspacePath(workspaceId: string, screen: string): string {
  return `/${workspaceId}/${screen}`;
}

export function workspaceHref(workspaceId: string, screen: string, month: string): string {
  const params = new URLSearchParams({ month });
  return `${workspacePath(workspaceId, screen)}?${params.toString()}`;
}
