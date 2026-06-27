import React, { useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import Header from '../components/landing/Header';

const Login = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { login } = useAuth();

    const [formData, setFormData] = useState({ email: '', password: '' });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    // forgot password state
    const [showForgot, setShowForgot] = useState(false);
    const [forgotEmail, setForgotEmail] = useState('');
    const [forgotLoading, setForgotLoading] = useState(false);
    const [recoveredPassword, setRecoveredPassword] = useState('');
    const [forgotError, setForgotError] = useState('');

    // Success message from signup redirect
    const successMsg = location.state?.message || '';

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
        setError('');
    };

    const ROLE_ROUTES = {
        'Admin': '/admin/dashboard',
        'Donor': '/donor#dashboard',
        'Receiver': '/receiver#dashboard',
        'Hospital': '/hospital#dashboard',
        'Ambulance': '/ambulance#dashboard',
        'Volunteer': '/volunteer#dashboard',
        'Elderly': '/elderly#dashboard',
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.email || !formData.password) {
            setError('Please enter both email and password.');
            return;
        }
        setLoading(true);
        setError('');
        try {
            const res = await api.post('/auth/login', formData);
            if (res.success) {
                login(res.data.user, res.data.token);
                const route = ROLE_ROUTES[res.data.user.role] || '/';
                navigate(route, { replace: true });
            } else {
                setError(res.message || 'Login failed.');
            }
        } catch (err) {
            setError(err?.response?.data?.message || 'Server error. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleForgotPassword = async (e) => {
        e.preventDefault();
        if (!forgotEmail) {
            setForgotError('Please enter your email.');
            return;
        }
        setForgotLoading(true);
        setForgotError('');
        setRecoveredPassword('');
        try {
            const res = await api.post('/auth/forgot-password-demo', { email: forgotEmail });
            if (res.success) {
                setRecoveredPassword(res.password);
            } else {
                setForgotError(res.message || 'Account not found.');
            }
        } catch (err) {
            setForgotError(err?.response?.data?.message || 'Server error. Please try again.');
        } finally {
            setForgotLoading(false);
        }
    };

    return (
        <div style={styles.page}>
            <Header />
            <div style={styles.container}>
                <div style={styles.card}>
                    {/* Logo + Title */}
                    <div style={styles.logoRow}>
                        <img src="/assets/logo.png" alt="MediConnect" style={styles.logo} onError={e => { e.target.style.display = 'none'; }} />
                        <span style={styles.brand}>MediConnect</span>
                    </div>
                    <h2 style={styles.title}>{showForgot ? 'Recover Password' : 'Welcome Back'}</h2>
                    <p style={styles.subtitle}>
                        {showForgot 
                            ? 'Enter your email to view your saved password (Demo)' 
                            : 'Sign in to your account to continue'}
                    </p>

                    {/* Success message */}
                    {successMsg && !showForgot && (
                        <div style={styles.successBox}>{successMsg}</div>
                    )}

                    {/* Error */}
                    {error && !showForgot && (
                        <div style={styles.errorBox}>{error}</div>
                    )}

                    {showForgot ? (
                        <form onSubmit={handleForgotPassword} style={styles.form}>
                            {forgotError && (
                                <div style={styles.errorBox}>{forgotError}</div>
                            )}
                            
                            {recoveredPassword && (
                                <div style={styles.successBox}>
                                    <div><strong>Account Found!</strong></div>
                                    <div style={{ marginTop: 8, fontSize: '1.2em' }}>
                                        Saved Password: <strong>{recoveredPassword}</strong>
                                    </div>
                                    <div style={{ marginTop: 4, fontSize: '0.8em', color: '#064e3b' }}>
                                        (Displaying in plain text for demo purposes)
                                    </div>
                                </div>
                            )}
                            
                            <div style={styles.group}>
                                <label style={styles.label}>Email Address</label>
                                <input
                                    type="email"
                                    value={forgotEmail}
                                    onChange={(e) => {
                                        setForgotEmail(e.target.value);
                                        setForgotError('');
                                        setRecoveredPassword('');
                                    }}
                                    placeholder="you@example.com"
                                    style={styles.input}
                                />
                            </div>

                            <button
                                type="submit"
                                style={forgotLoading ? { ...styles.btn, ...styles.btnDisabled } : styles.btn}
                                disabled={forgotLoading}
                            >
                                {forgotLoading ? 'Searching...' : 'Show My Password'}
                            </button>

                            <div style={{ textAlign: 'center', marginTop: 10 }}>
                                <button
                                    type="button"
                                    style={styles.forgotBtn}
                                    onClick={() => {
                                        setShowForgot(false);
                                        setRecoveredPassword('');
                                        setForgotError('');
                                    }}
                                >
                                    Back to Login
                                </button>
                            </div>
                        </form>
                    ) : (
                        <form onSubmit={handleSubmit} style={styles.form}>
                            {/* Email */}
                            <div style={styles.group}>
                                <label style={styles.label}>Email Address</label>
                                <input
                                    type="email"
                                    name="email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    placeholder="you@example.com"
                                    style={styles.input}
                                    autoComplete="username"
                                />
                            </div>

                            {/* Password */}
                            <div style={styles.group}>
                                <label style={styles.label}>Password</label>
                                <div style={styles.passwordWrap}>
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        name="password"
                                        value={formData.password}
                                        onChange={handleChange}
                                        placeholder="••••••••"
                                        style={{ ...styles.input, paddingRight: 44, marginBottom: 0 }}
                                        autoComplete="current-password"
                                    />
                                    <button
                                        type="button"
                                        style={styles.eyeBtn}
                                        onMouseDown={() => setShowPassword(true)}
                                        onMouseUp={() => setShowPassword(false)}
                                        onMouseLeave={() => setShowPassword(false)}
                                        tabIndex={-1}
                                    >
                                        {showPassword ? '👁️' : '🙈'}
                                    </button>
                                </div>
                            </div>
                            
                            <div style={{ textAlign: 'right', marginTop: -8, marginBottom: 4 }}>
                                <button
                                    type="button"
                                    style={styles.forgotBtn}
                                    onClick={() => setShowForgot(true)}
                                >
                                    Forgot Password?
                                </button>
                            </div>

                            {/* Submit */}
                            <button
                                type="submit"
                                style={loading ? { ...styles.btn, ...styles.btnDisabled } : styles.btn}
                                disabled={loading}
                            >
                                {loading ? 'Signing in...' : 'Sign In'}
                            </button>
                        </form>
                    )}

                    <p style={styles.signupText}>
                        Don't have an account?{' '}
                        <Link to="/signup" style={styles.link}>Create one here</Link>
                    </p>
                </div>
            </div>
        </div>
    );
};

const styles = {
    page: {
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #0f172a 0%, #1e3a5f 50%, #0f172a 100%)',
        display: 'flex',
        flexDirection: 'column',
    },
    container: {
        flex: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '100px 20px 40px',
    },
    card: {
        background: '#ffffff',
        borderRadius: 20,
        padding: '40px 48px',
        width: '100%',
        maxWidth: 440,
        boxShadow: '0 25px 60px rgba(0,0,0,0.35)',
    },
    logoRow: {
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        marginBottom: 24,
        justifyContent: 'center',
    },
    logo: { height: 40 },
    brand: { fontSize: '1.4rem', fontWeight: 800, color: '#0077b6' },
    title: { fontSize: '1.6rem', fontWeight: 800, color: '#1e293b', textAlign: 'center', margin: 0 },
    subtitle: { color: '#64748b', textAlign: 'center', marginTop: 6, marginBottom: 24, fontSize: '0.9rem' },
    successBox: {
        background: '#d1fae5', color: '#065f46', borderRadius: 10,
        padding: '12px 16px', marginBottom: 16, fontSize: '0.875rem', fontWeight: 600,
    },
    errorBox: {
        background: '#fee2e2', color: '#991b1b', borderRadius: 10,
        padding: '12px 16px', marginBottom: 16, fontSize: '0.875rem', fontWeight: 600,
    },
    form: { display: 'flex', flexDirection: 'column', gap: 18 },
    group: { display: 'flex', flexDirection: 'column', gap: 6 },
    label: { fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.04em', color: '#475569' },
    input: {
        padding: '12px 14px', border: '1.5px solid #e2e8f0',
        borderRadius: 10, fontSize: '0.9rem', outline: 'none',
        background: '#f8fafc', width: '100%', boxSizing: 'border-box',
        fontFamily: 'inherit', color: '#1e293b', marginBottom: 0,
        transition: 'border-color .2s',
    },
    passwordWrap: { position: 'relative' },
    eyeBtn: {
        position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
        background: 'transparent', border: 'none', cursor: 'pointer',
        fontSize: '1.1rem', padding: 2, lineHeight: 1,
    },
    btn: {
        background: 'linear-gradient(135deg, #0077b6, #0096c7)',
        color: '#fff', border: 'none', borderRadius: 12,
        padding: '14px', fontSize: '1rem', fontWeight: 700,
        cursor: 'pointer', transition: 'opacity .2s', marginTop: 4,
        width: '100%',
    },
    btnDisabled: { opacity: 0.6, cursor: 'not-allowed' },
    signupText: { textAlign: 'center', color: '#64748b', marginTop: 24, fontSize: '0.875rem' },
    link: { color: '#0077b6', fontWeight: 700, textDecoration: 'none' },
    forgotBtn: { 
        background: 'none', border: 'none', color: '#0077b6', 
        fontSize: '0.875rem', fontWeight: 600, cursor: 'pointer',
        padding: 0, textDecoration: 'underline'
    },
};

export default Login;
