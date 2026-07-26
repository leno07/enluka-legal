import type { Metadata, Viewport } from "next";
import { Inter, IBM_Plex_Mono, Fraunces } from "next/font/google";
import { AuthProvider } from "@/providers/auth-provider";
import { QueryProvider } from "@/providers/query-provider";
import { FeatureFlagsProvider } from "@/providers/feature-flags-provider";
import { getClientSafeFlags } from "@/lib/feature-flags";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

// "Chambers, modernised" type roles. next/font self-hosts, so there is no remote
// font dependency at runtime or during tests, with system fallbacks applied.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

// Data and provenance labels.
const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  weight: ["400", "500"],
  subsets: ["latin"],
  display: "swap",
});

// Display headings.
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Enluka LexSuite",
  description:
    "A governed UK legal-practice operating system for matters, deadlines, documents and financial control.",
  manifest: "/manifest.webmanifest",
  applicationName: "Enluka LexSuite",
  appleWebApp: { capable: true, title: "Enluka LexSuite", statusBarStyle: "black-translucent" },
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icon-192.svg" }],
  },
};

// Zoom is intentionally left enabled (no maximumScale) so pinch-zoom works for
// accessibility. themeColor tints the mobile browser and installed app chrome.
export const viewport: Viewport = {
  themeColor: "#0e1b17",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Read only the allow-listed, client-safe feature flags server-side and pass
  // their booleans to the client provider (no env names or secrets exposed).
  const flags = getClientSafeFlags();
  return (
    <html lang="en">
      <body
        className={`${inter.variable} ${plexMono.variable} ${fraunces.variable} antialiased`}
      >
        <a href="#content" className="skip-link">Skip to content</a>
        <FeatureFlagsProvider flags={flags}>
          <QueryProvider>
            <AuthProvider>
              <div id="content" tabIndex={-1}>
                {children}
              </div>
              <Toaster />
            </AuthProvider>
          </QueryProvider>
        </FeatureFlagsProvider>
      </body>
    </html>
  );
}
