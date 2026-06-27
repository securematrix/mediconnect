import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ProtectedRoute from '../components/ProtectedRoute';

// Auth Pages
import Login from '../pages/Login';
import Signup from '../pages/Signup';

// Dashboards
import AdminDashboard from '../pages/dashboards/AdminDashboard';
import DonorDashboard from '../pages/dashboards/DonorDashboard';
import ReceiverDashboard from '../pages/dashboards/ReceiverDashboard';
import HospitalDashboard from '../pages/dashboards/HospitalDashboard';
import AmbulanceDashboard from '../pages/dashboards/AmbulanceDashboard';
import ElderlyDashboard from '../pages/dashboards/ElderlyDashboard';
import VolunteerDashboard from '../pages/dashboards/VolunteerDashboard';
import LandingPage from '../pages/LandingPage';

// Routes Configuration

const AppRoutes = () => {
    const { user } = useAuth();

    return (
        <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/signup/:role" element={<Signup />} />

            {/* Admin Routes */}
            <Route path="/admin" element={<Navigate to="/admin/dashboard" />} />
            <Route path="/admin/dashboard" element={
                <ProtectedRoute roles={['Admin']}>
                    <AdminDashboard />
                </ProtectedRoute>
            } />

            <Route path="/donor" element={
                <ProtectedRoute roles={['Donor']}>
                    <DonorDashboard />
                </ProtectedRoute>
            } />

            <Route path="/receiver" element={
                <ProtectedRoute roles={['Receiver']}>
                    <ReceiverDashboard />
                </ProtectedRoute>
            } />

            <Route path="/hospital" element={
                <ProtectedRoute roles={['Hospital']}>
                    <HospitalDashboard />
                </ProtectedRoute>
            } />

            <Route path="/ambulance" element={
                <ProtectedRoute roles={['Ambulance']}>
                    <AmbulanceDashboard />
                </ProtectedRoute>
            } />

            <Route path="/elderly" element={
                <ProtectedRoute roles={['Elderly']}>
                    <ElderlyDashboard />
                </ProtectedRoute>
            } />

            <Route path="/volunteer" element={
                <ProtectedRoute roles={['Volunteer']}>
                    <VolunteerDashboard />
                </ProtectedRoute>
            } />

            {/* Redirect logic based on role */}
            <Route path="/" element={
                user ? (
                    <Navigate
                        to={user.role === 'Admin'
                            ? '/admin/dashboard'
                            : `/${user.role.toLowerCase().replace(/\s+/g, '')}#dashboard`
                        }
                        replace
                    />
                ) : (
                    <LandingPage />
                )
            } />

            <Route path="*" element={<Navigate to="/" />} />
        </Routes>
    );
};

export default AppRoutes;
