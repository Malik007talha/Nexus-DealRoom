import { Navigate, Route, Routes } from 'react-router-dom';
import { ROLES } from '../constants/index.js';
import { AppShell } from '../layouts/AppShell.jsx';
import { AuthLayout } from '../layouts/AuthLayout.jsx';
import { PublicLayout } from '../layouts/PublicLayout.jsx';
import { ApprovalsPage } from '../pages/ApprovalsPage.jsx';
import { DashboardPage } from '../pages/DashboardPage.jsx';
import { DealDetailPage } from '../pages/DealDetailPage.jsx';
import { DealFormPage } from '../pages/DealFormPage.jsx';
import { DealsPage } from '../pages/DealsPage.jsx';
import { LoginPage } from '../pages/LoginPage.jsx';
import { PipelinePage } from '../pages/PipelinePage.jsx';
import { ProductsPage } from '../pages/ProductsPage.jsx';
import { QuoteDetailPage } from '../pages/QuoteDetailPage.jsx';
import { QuoteFormPage } from '../pages/QuoteFormPage.jsx';
import { RegisterPage } from '../pages/RegisterPage.jsx';
import { SignPage } from '../pages/SignPage.jsx';
import { GuestOnly, RequireAuth, RequireRole } from './guards.jsx';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage.jsx';
import { ResetPasswordPage } from '../pages/ResetPasswordPage.jsx';

export function AppRoutes() {
  return (
    <Routes>
      {/* Public: opened by clients from an emailed link. No login required. */}
      <Route element={<PublicLayout />}>
        <Route path="/sign/:token" element={<SignPage />} />
      </Route>

      <Route element={<GuestOnly />}>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
        </Route>
      </Route>

      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/deals" element={<DealsPage />} />
          <Route path="/deals/new" element={<DealFormPage />} />
          <Route path="/deals/:id" element={<DealDetailPage />} />
          <Route path="/deals/:id/edit" element={<DealFormPage />} />
          <Route path="/pipeline" element={<PipelinePage />} />
          <Route path="/deals/:dealId/quotes/new" element={<QuoteFormPage />} />
          <Route path="/quotes/:id" element={<QuoteDetailPage />} />
          <Route path="/quotes/:id/edit" element={<QuoteFormPage />} />
          <Route element={<RequireRole role={ROLES.SALES_MANAGER} />}>
            <Route path="/approvals" element={<ApprovalsPage />} />
            <Route path="/products" element={<ProductsPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}