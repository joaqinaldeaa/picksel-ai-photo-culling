import SiteNav from "@/components/SiteNav";
import RevealProvider from "@/components/RevealProvider";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteNav />
      <RevealProvider />
      {children}
    </>
  );
}
