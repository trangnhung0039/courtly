import type { Metadata } from 'next';
import './globals.css';
import { Toaster } from '@/components/toast';
import { AuthProvider } from '@/components/auth-provider';

const siteUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3003';
const defaultTitle = 'Courtly Admin - Quản trị hệ thống';
const defaultDescription =
  'Bảng điều khiển quản trị Courtly: duyệt hồ sơ, người dùng, tài chính, cấu hình và vận hành.';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: defaultTitle,
    template: '%s | Courtly Admin',
  },
  description: defaultDescription,
  applicationName: 'Courtly Admin',
  keywords: ['Courtly', 'admin', 'quản trị', 'cầu lông', 'backoffice'],
  authors: [{ name: 'Courtly', url: siteUrl }],
  creator: 'Courtly',
  robots: {
    index: false,
    follow: false,
  },
  openGraph: {
    type: 'website',
    locale: 'vi_VN',
    url: siteUrl,
    siteName: 'Courtly Admin',
    title: defaultTitle,
    description: defaultDescription,
  },
  twitter: {
    card: 'summary_large_image',
    title: defaultTitle,
    description: defaultDescription,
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
        <AuthProvider>
          {children}
        </AuthProvider>
        <Toaster />
      </body>
    </html>
  );
}
