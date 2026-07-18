import type { Metadata } from "next";
import "./globals.css";
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";
import { BridgeProvider } from "@/components/bridge-provider";
import { Toaster } from "@/components/ui/sonner";
import { LogoLink } from "@/components/logo-link";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });

const appName = "Friday Release Simulator";
const appDescription =
  "You are the on-call engineer. Balance the team's tension and survive until Monday in a Reigns-style game about a Friday release.";

export const metadata: Metadata = {
  title: {
    default: appName,
    template: `%s · ${appName}`,
  },
  description: appDescription,
  metadataBase: new URL("https://game.azalio.net"),
  applicationName: appName,
  keywords: [
    "game",
    "release",
    "Friday",
    "engineer",
    "swipe",
    "reigns",
    "simulator",
  ],
  openGraph: {
    title: appName,
    description: appDescription,
    type: "website",
    locale: "en_US",
    siteName: appName,
  },
  twitter: {
    card: "summary_large_image",
    title: appName,
    description: appDescription,
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
  manifest: "/manifest.json",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={cn("font-sans", geist.variable)}>
      <body className="antialiased min-h-screen bg-background flex flex-col">
        <BridgeProvider />
        <header className="sticky top-0 z-50 w-full border-b bg-background/80 backdrop-blur-md">
          <div className="container mx-auto px-4 h-14 flex items-center">
            <LogoLink appName={appName} />
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="border-t">
          <div className="container mx-auto px-4 py-6 text-center text-xs text-muted-foreground">
            © {new Date().getFullYear()} {appName} &middot;{" "}
            <a
              href="https://t.me/azalio_tech"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-foreground transition-colors"
            >
              Telegram channel
            </a>
          </div>
        </footer>
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}
