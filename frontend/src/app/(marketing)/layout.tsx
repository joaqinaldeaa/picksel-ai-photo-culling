import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import RevealProvider from "@/components/RevealProvider";

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <SiteNav />
      <RevealProvider />
      <main>{children}</main>
      <SiteFooter />
    </>
  );
}
