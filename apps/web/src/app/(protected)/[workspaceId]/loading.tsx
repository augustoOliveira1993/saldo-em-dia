export default function WorkspaceLoading() {
  return (
    <div aria-label="Carregando tela" className="mx-auto max-w-7xl space-y-5 p-5 sm:p-8">
      <div className="h-7 w-52 animate-pulse rounded bg-muted" />
      <div className="h-4 w-80 max-w-full animate-pulse rounded bg-muted" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-28 animate-pulse rounded-lg border bg-card" />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-lg border bg-card" />
    </div>
  );
}
