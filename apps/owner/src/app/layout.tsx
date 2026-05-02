import type { Metadata } from 'next';
import './globals.css';
import { Toaster } from '@/components/toast';
import { Providers } from '@/components/providers';

const siteUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3002';
const defaultTitle = 'Courtly Owner - Quản lý sân cầu lông';
const defaultDescription =
  'Ứng dụng dành cho chủ sân: xác minh, chi nhánh, lịch sân, tài chính, hạng thành viên và khuyến mãi.';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: defaultTitle,
    template: '%s | Courtly Owner',
  },
  description: defaultDescription,
  applicationName: 'Courtly Owner',
  keywords: ['Courtly', 'chủ sân', 'quản lý sân', 'cầu lông', 'doanh thu sân'],
  authors: [{ name: 'Courtly', url: siteUrl }],
  creator: 'Courtly',
  openGraph: {
    type: 'website',
    locale: 'vi_VN',
    url: siteUrl,
    siteName: 'Courtly Owner',
    title: defaultTitle,
    description: defaultDescription,
  },
  twitter: {
    card: 'summary_large_image',
    title: defaultTitle,
    description: defaultDescription,
  },
  robots: {
    index: false,
    follow: false,
  },
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi" className="[scrollbar-gutter:stable]">
      <body className="font-sans antialiased">
        <Providers>
          {children}
        </Providers>
        <Toaster />
      </body>
    </html>
  );
}
