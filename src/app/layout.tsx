import type { Metadata } from "next";
import { AppProvider } from "@/components/AppContext";
import { AppShell } from "@/components/AppShell";
import { ThemeProvider } from "@/components/ThemeProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "InterviewGoal — Interview Prep App",
  description:
    "Focused CBT mock interview prep for QuantDeveloper and SDE/SWE with topic roadmaps, daily mocks, and diagnostic analytics.",
  icons: {
    icon: "/icon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>
          <AppProvider>
            <AppShell>{children}</AppShell>
          </AppProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
