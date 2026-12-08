import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';

import LandingPage from './pages/LandingPage';
import AboutPage from './pages/AboutPage';
import HowItWorksPage from './pages/HowItWorksPage';
import DonorRegistrationPage from './pages/DonorRegistrationPage';
import UserRegistrationPage from './pages/UserRegistrationPage';
import LoginPage from './pages/LoginPage';
import DonorDashboardPage from './pages/DonorDashboardPage';
import PatientDashboardPage from './pages/PatientDashboardPage';
import HospitalDashboardPage from './pages/HospitalDashboardPage';
import FindDonorsPage from './pages/FindDonorsPage';
import HospitalsDirectoryPage from './pages/HospitalsDirectoryPage';
import CreateRequestPage from './pages/CreateRequestPage';
import EmergencyRequestsPage from './pages/EmergencyRequestsPage';
import RequestDetailsPage from './pages/RequestDetailsPage';
import NotificationCenterPage from './pages/NotificationCenterPage';
import DonationHistoryPage from './pages/DonationHistoryPage';
import UserProfilePage from './pages/UserProfilePage';
import HospitalProfilePage from './pages/HospitalProfilePage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import UserManagementPage from './pages/UserManagementPage';
import RequestManagementPage from './pages/RequestManagementPage';
import SupportPage from './pages/SupportPage';
import AIAssistantPage from './pages/AIAssistantPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';

function DashboardRedirect() {
  const { getDashboardPath } = useAuth();
  return <Navigate to={getDashboardPath()} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <div className="flex min-h-screen flex-col bg-slate-bg">
        <Navbar />
        <main className="flex-1">
          <Routes>
            {/* Public Pages */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="/register/donor" element={<DonorRegistrationPage />} />
            <Route path="/register" element={<UserRegistrationPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/donors" element={<FindDonorsPage />} />
            <Route path="/hospitals" element={<HospitalsDirectoryPage />} />
            <Route path="/requests" element={<EmergencyRequestsPage />} />
            <Route path="/requests/:id" element={<RequestDetailsPage />} />
            <Route path="/ai-assistant" element={<AIAssistantPage />} />
            <Route path="/support" element={<SupportPage />} />

            {/* Generic Role Dashboard Redirect */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardRedirect />
                </ProtectedRoute>
              }
            />

            {/* Donor Routes */}
            <Route
              path="/donor/dashboard"
              element={
                <ProtectedRoute allowedRoles={['donor']}>
                  <DonorDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/donations"
              element={
                <ProtectedRoute allowedRoles={['donor']}>
                  <DonationHistoryPage />
                </ProtectedRoute>
              }
            />

            {/* Patient Routes */}
            <Route
              path="/patient/dashboard"
              element={
                <ProtectedRoute allowedRoles={['patient']}>
                  <PatientDashboardPage />
                </ProtectedRoute>
              }
            />

            {/* Hospital Routes */}
            <Route
              path="/hospital/dashboard"
              element={
                <ProtectedRoute allowedRoles={['hospital']}>
                  <HospitalDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/hospital/profile"
              element={
                <ProtectedRoute allowedRoles={['hospital']}>
                  <HospitalProfilePage />
                </ProtectedRoute>
              }
            />

            {/* Shared Authenticated Routes */}
            <Route
              path="/requests/new"
              element={
                <ProtectedRoute allowedRoles={['patient', 'hospital', 'admin']}>
                  <CreateRequestPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/notifications"
              element={
                <ProtectedRoute>
                  <NotificationCenterPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <UserProfilePage />
                </ProtectedRoute>
              }
            />

            {/* Admin Routes */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <UserManagementPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/requests"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <RequestManagementPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </AuthProvider>
  );
}
