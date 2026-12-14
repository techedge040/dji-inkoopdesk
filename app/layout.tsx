import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "./style.css";

export const metadata: Metadata = {
  title: "Inkoopdesk — Relaties & inkoop",
  description: "Beheer je relaties, producten en inkoopdocumenten op één plek.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="nl"><body>{children}</body></html>;
}
