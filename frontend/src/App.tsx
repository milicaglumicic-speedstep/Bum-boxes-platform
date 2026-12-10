import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { ConfiguratorProvider } from './context/ConfiguratorContext';
import { CheckoutPage } from './pages/CheckoutPage';
import { ConfiguratorPage } from './pages/ConfiguratorPage';
import { ConfirmationPage } from './pages/ConfirmationPage';
import { CustomQuoteRequestPage } from './pages/CustomQuoteRequestPage';
import { HomePage } from './pages/HomePage';
import { QuotePage } from './pages/QuotePage';
import { SandboxPayPage } from './pages/SandboxPayPage';
import { StaffLoginPage } from './pages/StaffLoginPage';
import { StaffOrdersPage } from './pages/StaffOrdersPage';
import { TrackingPage } from './pages/TrackingPage';

export function App() {
  return (
    <ConfiguratorProvider>
      <BrowserRouter>
        <div className="app-shell">
          <Navbar />
          <main className="page-container">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/konfigurator" element={<ConfiguratorPage />} />
              <Route path="/placanje" element={<CheckoutPage />} />
              <Route path="/placanje/sandbox" element={<SandboxPayPage />} />
              <Route path="/potvrda" element={<ConfirmationPage />} />
              <Route path="/ponuda/zahtev" element={<CustomQuoteRequestPage />} />
              <Route path="/ponuda/:quoteCode" element={<QuotePage />} />
              <Route path="/prati" element={<TrackingPage />} />
              <Route path="/radionica/prijava" element={<StaffLoginPage />} />
              <Route path="/radionica/porudzbine" element={<StaffOrdersPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </ConfiguratorProvider>
  );
}

export default App;
