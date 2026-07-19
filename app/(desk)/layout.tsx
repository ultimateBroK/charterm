import { DeskProviders } from "@/components/layout/desk-providers";

export default function DeskLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <DeskProviders>{children}</DeskProviders>;
}
