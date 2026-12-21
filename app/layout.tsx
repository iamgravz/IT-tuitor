import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { LAYOUT_SCRIPT } from '@/lib/layout-script';
import { Toaster } from '@/components/ui/sonner';
import './globals.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

export const metadata: Metadata = {
  title: { default: 'NEXA: learn IT by doing', template: '%s · NEXA' },
  description: 'An AI-powered learning platform for IT students: tutor, IDE, Git lab, quizzes and a roadmap.',
};

export const viewport: Viewport = {
  themeColor: '#101112',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`dark ${geistSans.variable} ${geistMono.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Applies the saved sidebar and NEXA panel layout before first paint. */}
        <script dangerouslySetInnerHTML={{ __html: LAYOUT_SCRIPT }} />
      </head>
      <body className="min-h-full bg-background font-sans text-foreground">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-md focus:bg-foreground focus:px-3 focus:py-2 focus:text-background">
          Skip to content
        </a>
        {children}
        <Toaster position="bottom-right" />
      </body>
    </html>
  );
}
