import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';
import { LoadingSpinner } from './components';
import { ProtectedRoute, PublicOnlyRoute } from './components/ProtectedRoute';
import PublicLayout from './layouts/PublicLayout';
import DashboardLayout from './layouts/DashboardLayout';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import MarketplacePage from './pages/MarketplacePage';
import SmartMatchPage from './pages/SmartMatchPage';
import PublicProfilePage from './pages/PublicProfilePage';
import AddItemPage from './pages/AddItemPage';
import ItemDetailsPage from './pages/ItemDetailsPage';
import MyListingsPage from './pages/MyListingsPage';
import SentRequestsPage from './pages/SentRequestsPage';
import ReceivedRequestsPage from './pages/ReceivedRequestsPage';
import RequestDetailsPage from './pages/RequestDetailsPage';
import MyBorrowingsPage from './pages/MyBorrowingsPage';
import TransactionDetailsPage from './pages/TransactionDetailsPage';
import ProfilePage from './pages/ProfilePage';

function AdaptiveMarketplaceLayout() {
  const { isAuthenticated, initializing } = useAuth();
  if (initializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <LoadingSpinner size="lg" label="Loading ShareCircle AI..." />
      </div>
    );
  }
  return isAuthenticated ? <DashboardLayout /> : <PublicLayout />;
}

function KeyedItemDetails() {
  const { id } = useParams();
  return <ItemDetailsPage key={id} />;
}

function KeyedPublicProfile() {
  const { userId } = useParams();
  return <PublicProfilePage key={userId} />;
}

function KeyedRequestDetails() {
  const { id } = useParams();
  return <RequestDetailsPage key={id} />;
}

function KeyedTransactionDetails() {
  const { id } = useParams();
  return <TransactionDetailsPage key={id} />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<LandingPage />} />
            <Route element={<PublicOnlyRoute />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
            </Route>
          </Route>

          <Route element={<AdaptiveMarketplaceLayout />}>
            <Route path="/marketplace" element={<MarketplacePage />} />
            <Route path="/smart-match" element={<SmartMatchPage />} />
            <Route path="/items/:id" element={<KeyedItemDetails />} />
            <Route path="/users/:userId" element={<KeyedPublicProfile />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route element={<DashboardLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/add-item" element={<AddItemPage />} />
              <Route path="/my-listings" element={<MyListingsPage />} />
              <Route path="/sent-requests" element={<SentRequestsPage />} />
              <Route path="/received-requests" element={<ReceivedRequestsPage />} />
              <Route path="/requests/:id" element={<KeyedRequestDetails />} />
              <Route
                path="/my-requests"
                element={<Navigate to="/received-requests" replace />}
              />
              <Route path="/my-borrowings" element={<MyBorrowingsPage />} />
              <Route path="/transactions/:id" element={<KeyedTransactionDetails />} />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
