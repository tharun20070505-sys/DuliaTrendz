import './monitoring.js';
import * as Sentry from '@sentry/react';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';

import App from './App';
import './index.css';

import { AuthProvider } from './context/AuthContext';
import { SettingsProvider } from './context/SettingsContext';
import { CartProvider } from './context/CartContext';
import { WishlistProvider } from './context/WishlistContext';

import { SpeedInsights } from '@vercel/speed-insights/react';

function ErrorButton() {
  return (
    <button
      type="button"
      style={{ position: 'fixed', bottom: 16, left: 16, zIndex: 99999 }}
      onClick={() => { throw new Error('This is your first error!'); }}
    >
      Break the world
    </button>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'), {
  onRecoverableError: Sentry.reactErrorHandler(),
});

root.render(
  <React.StrictMode>
    <Sentry.ErrorBoundary
      fallback={
        <main role="alert">
          <p>Something went wrong while loading Dulia Trendz.</p>
          <button type="button" onClick={() => window.location.reload()}>Reload page</button>
        </main>
      }
    >
      {import.meta.env.DEV && import.meta.env.VITE_SENTRY_DSN &&
        new URLSearchParams(window.location.search).has('sentry-test') && <ErrorButton />}
      <BrowserRouter>
        <AuthProvider>
          <SettingsProvider>
            <CartProvider>
              <WishlistProvider>
                <App />
                <SpeedInsights />
                <Toaster
                  position="top-right"
                  toastOptions={{
                    duration: 3500,
                    style: {
                      background: '#292524',
                      color: '#F7F0E8',
                      fontSize: '12px',
                      borderRadius: '2px',
                      border: '1px solid rgba(217, 185, 155, 0.4)',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                    },
                    success: {
                      iconTheme: {
                        primary: '#641F36',
                        secondary: '#F7F0E8',
                      },
                    },
                  }}
                />
              </WishlistProvider>
            </CartProvider>
          </SettingsProvider>
        </AuthProvider>
      </BrowserRouter>
    </Sentry.ErrorBoundary>
  </React.StrictMode>
);
