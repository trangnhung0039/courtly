import type { Metadata } from 'next';
import './globals.css';
import { Toaster } from '@/components/toast';
import { Providers } from '@/components/providers';

const siteUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';
const defaultTitle = 'Courtly - Đặt sân cầu lông';
const defaultDescription =
  'Tìm sân, đặt lịch và thanh toán cầu lông trực tuyến. Courtly kết nối khách chơi với hệ thống sân uy tín.';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: defaultTitle,
    template: '%s | Courtly',
  },
  description: defaultDescription,
  applicationName: 'Courtly',
  keywords: [
    'Courtly',
    'cầu lông',
    'đặt sân',
    'booking sân',
    'sân cầu lông',
    'thể thao',
  ],
  authors: [{ name: 'Courtly', url: siteUrl }],
  creator: 'Courtly',
  openGraph: {
    type: 'website',
    locale: 'vi_VN',
    url: siteUrl,
    siteName: 'Courtly',
    title: defaultTitle,
    description: defaultDescription,
  },
  twitter: {
    card: 'summary_large_image',
    title: defaultTitle,
    description: defaultDescription,
  },
  robots: {
    index: true,
    follow: true,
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
    <html lang="vi">
      <body className="font-sans antialiased">
        <Providers>
          {children}
        </Providers>
        <Toaster />
      </body>
    </html>
  );
}
