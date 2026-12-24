export default function WorkspaceTemplate({ children }: { children: React.ReactNode }) {
  return (
    <div className="page-transition-wrapper">
      <div className="page-enter">{children}</div>
    </div>
  );
}
