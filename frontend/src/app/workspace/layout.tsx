import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Picksel Studio — AI Photo Culling",
  description: "Open the Picksel culling workspace to analyze and sort your photos.",
};

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
