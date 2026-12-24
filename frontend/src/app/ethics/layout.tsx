import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import RevealProvider from "@/components/RevealProvider";

export default function EthicsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteNav />
      <RevealProvider />
      <main>{children}</main>
      <SiteFooter />
    </>
  );
}
