export default function MarketingTemplate({
  children,
}: {
  children: React.ReactNode;
}) {
  // page-transition-wrapper triggers the CRT static noise + scan-line sweep overlay.
  // page-enter gives the content itself the pip-boy brightness/rise entrance.
  return (
    <div className="page-transition-wrapper">
      <div className="page-enter">{children}</div>
    </div>
  );
}
