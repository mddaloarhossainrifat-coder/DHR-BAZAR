import React from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StoreProvider, useStore } from './context/StoreContext';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { WhatsAppButton } from './components/WhatsAppButton';
import { PromoPopupModal } from './components/PromoPopupModal';
import { SearchOverlayModal } from './components/SearchOverlayModal';
import { SeoManager } from './components/SeoManager';
import { LayoutSizeStyleInjector } from './components/LayoutSizeStyleInjector';
import { VisualCustomizerBridge } from './components/VisualCustomizerBridge';
import { BrandedSplashScreen, RouteTransitionBar } from './components/BrandedLoader';
import { FloatingRobotOverlay } from './components/FloatingRobotOverlay';
import { RobotCompanionProvider } from './context/RobotCompanionContext';
import { HomePage } from './pages/HomePage';
import { ShopPage } from './pages/ShopPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CartAndCheckoutPage } from './pages/CartAndCheckoutPage';
import { OrderConfirmationPage } from './pages/OrderConfirmationPage';
import { OrderTrackingPage } from './pages/OrderTrackingPage';
import { CustomerAccountPage } from './pages/CustomerAccountPage';
import { StaticPages } from './pages/StaticPages';
import { NotFoundPage } from './pages/NotFoundPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

const AppRouter: React.FC = () => {
  const { currentPath, toast, isCustomerPreview } = useStore();

  const isAdminDashboard = !isCustomerPreview && currentPath === '/admin';
  const isAdminLogin = !isCustomerPreview && currentPath === '/admin/login';

  const renderPage = () => {
    if (isCustomerPreview && currentPath.startsWith('/admin')) {
      return <HomePage />;
    }
    if (currentPath === '/' || currentPath === '') return <HomePage />;
    if (currentPath === '/shop') return <ShopPage mode="shop" />;
    if (currentPath === '/categories') return <ShopPage mode="categories" />;
    if (currentPath.startsWith('/category/')) {
      const slug = decodeURIComponent(currentPath.replace('/category/', '').split('/')[0]);
      return <ShopPage mode="shop" categorySlug={slug} />;
    }
    if (currentPath === '/wishlist') return <ShopPage mode="wishlist" />;
    if (currentPath.startsWith('/product/')) {
      const id = decodeURIComponent(currentPath.replace('/product/', '').split('/')[0]);
      return <ProductDetailPage productId={id} />;
    }
    if (currentPath === '/checkout' || currentPath === '/cart') {
      return <CartAndCheckoutPage />;
    }
    if (currentPath === '/order-confirmation') return <OrderConfirmationPage />;
    if (currentPath === '/track') return <OrderTrackingPage />;
    if (currentPath.startsWith('/track/')) {
      const tokenParam = decodeURIComponent(currentPath.replace('/track/', '').split('/')[0]);
      return <OrderTrackingPage tokenParam={tokenParam} />;
    }
    if (currentPath === '/account') return <CustomerAccountPage />;
    if (currentPath === '/about') return <StaticPages page="about" />;
    if (currentPath === '/contact') return <StaticPages page="contact" />;
    if (currentPath === '/privacy') return <StaticPages page="privacy" />;
    if (currentPath === '/terms') return <StaticPages page="terms" />;
    if (currentPath === '/refund') return <StaticPages page="refund" />;
    if (isAdminLogin) return <AdminLoginPage />;
    if (isAdminDashboard) return <AdminDashboardPage />;
    return <NotFoundPage />;
  };

  return (
    <div className="relative min-h-screen min-w-0 w-full overflow-x-clip flex flex-col bg-[var(--dhr-canvas)] text-[var(--dhr-ink)]">
      <SeoManager />
      {!isAdminDashboard && <LayoutSizeStyleInjector />}
      <RouteTransitionBar />
      <BrandedSplashScreen />
      {!isAdminDashboard && <Header />}
      <div
        key={currentPath}
        className={`flex-1 min-w-0 animate-page-enter ${!isAdminDashboard ? 'pb-24 md:pb-0' : ''}`}
      >
        {renderPage()}
        {!isAdminDashboard && <VisualCustomizerBridge />}
      </div>
      {!isAdminDashboard && !isAdminLogin && <Footer />}
      {!isAdminDashboard && !isAdminLogin && <WhatsAppButton />}
      <FloatingRobotOverlay />
      {!isAdminDashboard && <CartDrawer />}
      {!isAdminDashboard && <SearchOverlayModal />}
      {!isAdminDashboard && !isAdminLogin && <PromoPopupModal />}

      {toast && (
        <div
          role="status"
          className={`fixed z-50 top-16 right-4 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-lg border animate-pop-in ${
            toast.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : toast.type === 'info'
              ? 'bg-[var(--dhr-surface)] border-[var(--dhr-border)] text-[var(--dhr-ink)]'
              : 'bg-[var(--dhr-ink)] border-transparent text-[var(--dhr-canvas)]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <RobotCompanionProvider>
          <AppRouter />
        </RobotCompanionProvider>
      </StoreProvider>
    </ErrorBoundary>
  );
}
