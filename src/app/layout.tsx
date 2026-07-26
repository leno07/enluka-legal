import type { Metadata } from "next";
import { Inter, Geist_Mono, Source_Serif_4 } from "next/font/google";
import { AuthProvider } from "@/providers/auth-provider";
import { QueryProvider } from "@/providers/query-provider";
import { FeatureFlagsProvider } from "@/providers/feature-flags-provider";
import { getClientSafeFlags } from "@/lib/feature-flags";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Editorial serif for headings. next/font self-hosts, so there is no remote
// font dependency at runtime or during tests, and a system-serif fallback is
// applied automatically.
const sourceSerif = Source_Serif_4({
  variable: "--font-source-serif",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Enluka LexSuite",
  description:
    "A governed UK legal-practice operating system for matters, deadlines, documents and financial control.",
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
        className={`${inter.variable} ${geistMono.variable} ${sourceSerif.variable} antialiased`}
      >
        <FeatureFlagsProvider flags={flags}>
          <QueryProvider>
            <AuthProvider>
              {children}
              <Toaster />
            </AuthProvider>
          </QueryProvider>
        </FeatureFlagsProvider>
      </body>
    </html>
  );
}
