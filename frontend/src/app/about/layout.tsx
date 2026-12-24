import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About Picksel — AI Photo Culling Studio",
  description: "Learn how Picksel uses ensemble machine learning to help photographers identify their best shots.",
};

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
