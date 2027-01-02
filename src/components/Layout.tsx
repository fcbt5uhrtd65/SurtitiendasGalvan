import { Outlet } from 'react-router';
import Header from './Header';
import Footer from './Footer';
import MobileNav from './MobileNav';
import CookieBanner from './CookieBanner';
import WelcomeModal from './WelcomeModal';

export default function Layout() {
  return (
    <div className="storefront min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 pb-24 md:pb-0">
        <Outlet />
      </main>
      <Footer />
      <MobileNav />
      <CookieBanner />
      <WelcomeModal />
    </div>
  );
}
