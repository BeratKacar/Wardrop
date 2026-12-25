import './globals.css';

export const metadata = {
  title: 'My Stylist',
  description: 'Daily outfit suggestions from your own wardrobe',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#faf6f2',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
