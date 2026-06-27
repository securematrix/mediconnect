import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ProtectedRoute = ({ children, roles }) => {
    const { user } = useAuth();

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    if (roles && !roles.includes(user.role)) {
        // Role mismatch - redirect to the user's own dashboard
        const rolePath = user.role.toLowerCase();
        return <Navigate to={`/${rolePath}`} replace />;
    }

    return children;
};

export default ProtectedRoute;
