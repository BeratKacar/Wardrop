import './globals.css';
import Stars from './Stars';

export const metadata = {
  title: 'My Stylist',
  description: 'Daily outfit suggestions from your own wardrobe',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#a8244f',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <Stars />
        {children}
      </body>
    </html>
  );
}
