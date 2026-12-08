import type { Metadata, Viewport } from "next";
import { AuthProvider } from "@/lib/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Home Made Food — Health & Diet Planner",
    template: "%s · Home Made Food",
  },
  description:
    "Home Made Food customer workspace for personalized weekly diet planning, private medical reports, and grocery lists.",
  applicationName: "Home Made Food",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#F7F6F2",
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full" data-scroll-behavior="smooth">
      <body className="min-h-full">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
