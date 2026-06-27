import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
    ShieldAlert, MapPin, Activity, Phone, CheckCircle,
    Clock, Navigation, RefreshCcw,    History, LayoutDashboard, Settings,
    Car, AlertCircle, TrendingUp, LogOut, User, Siren, Users, Link2, Link2Off, Bell,
    CalendarClock, Trash2, Camera, FileText, Eye, EyeOff, ShieldCheck, Info, CheckCircle2, X
} from 'lucide-react';
import { validatePhone, validateName, sanitizePhone, sanitizeName, PHONE_ERROR_MESSAGE, NAME_ERROR_MESSAGE } from '../../utils/validation';
import api from '../../services/api';
import API_BASE_URL from '../../config/api';
import { useAuth } from '../../context/AuthContext';

const BASE_URL = API_BASE_URL.replace('/api', '');

const KERALA_DISTRICTS_LIST = [
    "Alappuzha", "Ernakulam", "Idukki", "Kannur", "Kasaragod", "Kollam",
    "Kottayam", "Kozhikode", "Malappuram", "Palakkad", "Pathanamthitta",
    "Thiruvananthapuram", "Thrissur", "Wayanad"
];
import Header from '../../components/landing/Header';
import Footer from '../../components/landing/Footer';
import HeroSlider from '../../components/landing/HeroSlider';
import AboutSection from '../../components/landing/AboutSection';
import AmbulanceServicesSection from '../../components/landing/AmbulanceServicesSection';
import ContentSection from '../../components/landing/ContentSection';
import ContactSection from '../../components/landing/ContactSection';
import '../../App.css';
import '../../styles/VolunteerDashboard.css';
import '../../styles/AmbulanceDashboard.css';

const NAV_ITEMS = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'requests', label: 'Alert Queue', icon: AlertCircle },
    { id: 'elders', label: 'Elder Users', icon: Users },
    { id: 'prebookings', label: 'Pre-bookings', icon: CalendarClock },
    { id: 'acceptedbookings', label: 'Accepted Bookings', icon: CheckCircle },
    { id: 'active', label: 'Active Mission', icon: Navigation },
    { id: 'Profile', label: 'My Profile', icon: User },
    { id: 'Settings', label: 'Account Settings', icon: Settings },
    { id: 'history', label: 'Trip Logs', icon: History },
];

const AmbulanceDashboard = () => {
    const { user, logout, updateUser } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [activeTab, setActiveTab] = useState('overview');
    const [stats, setStats] = useState({ total_trips: 0, today_requests: 0, current_status: 'Available', active_trip_id: null, pending_elder_requests: 0 });
    const [requests, setRequests] = useState([]);
    const [activeTrip, setActiveTrip] = useState(null);
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // Elder connection state
    const [elderRequests, setElderRequests] = useState({ pending: [], active: [] });
    const [elderSosAlerts, setElderSosAlerts] = useState([]);
    const [prebookings, setPrebookings] = useState([]);
    const [acceptedBookings, setAcceptedBookings] = useState([]);

    // Profile & Settings State
    const [profileForm, setProfileForm] = useState({
        name: '', phone: '', district: '', place: '', address: '',
        vehicle_number: '', license_number: ''
    });
    const [passwordForm, setPasswordForm] = useState({ newPassword: '', confirmPassword: '' });
    const [realTimeErrors, setRealTimeErrors] = useState({});
    const [profilePhotoPath, setProfilePhotoPath] = useState(null);
    const [idProofPath, setIdProofPath] = useState(null);
    const [profilePicPreview, setProfilePicPreview] = useState(null);
    const [selectedProfilePic, setSelectedProfilePic] = useState(null);
    const [idProofPreview, setIdProofPreview] = useState(null);
    const [selectedIdProof, setSelectedIdProof] = useState(null);
    const [showProfilePicModal, setShowProfilePicModal] = useState(false);
    const [showIdProofModal, setShowIdProofModal] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const buildUrl = (path) => {
        if (!path) return null;
        if (path.startsWith('http')) return path;
        const cleanPath = path.replace(/\\/g, '/');
        return `${BASE_URL}/${cleanPath}`;
    };

    useEffect(() => {
        fetchInitialData();
        const interval = setInterval(refreshData, 8000);
        return () => clearInterval(interval);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeTab]);

    const fetchInitialData = async () => {
        setLoading(true);
        await Promise.all([refreshData(), fetchProfile()]);
        setLoading(false);
    };

    const refreshData = async () => {
        try {
            const [statsRes, reqsRes, elderReqRes, elderSosRes] = await Promise.all([
                api.get('/ambulance/stats'),
                api.get('/ambulance/requests'),
                api.get('/ambulance/connection/elder-requests').catch(() => ({ success: false })),
                api.get('/ambulance/elder-sos-alerts').catch(() => ({ success: false })),
            ]);

            if (statsRes.success) setStats(statsRes.data);
            if (reqsRes.success) setRequests(reqsRes.data);
            if (elderReqRes.success) setElderRequests(elderReqRes.data);
            if (elderSosRes.success) setElderSosAlerts(elderSosRes.data);

            // Fetch pre-bookings
            const prebookRes = await api.get('/ambulance/prebooking-requests').catch(() => ({ success: false }));
            if (prebookRes.success) setPrebookings(prebookRes.data);

            const acceptedPbRes = await api.get('/ambulance/my-accepted-prebookings').catch(() => ({ success: false }));
            if (acceptedPbRes.success) setAcceptedBookings(acceptedPbRes.data);

            // Always fetch active trip so the status wizard is always up-to-date
            const activeRes = await api.get('/ambulance/active-trip').catch(() => null);
            if (activeRes?.success) setActiveTrip(activeRes.data);
            else setActiveTrip(null);

            if (activeTab === 'history') {
                const histRes = await api.get('/ambulance/history');
                if (histRes.success) setHistory(histRes.data);
            }

            setError('');
        } catch (err) {
            if (err.response?.status === 403) {
                setError('pending');
            }
        }
    };

    // Dedicated helper so we can call it without worrying about stale activeTab closure
    const fetchActiveTrip = async () => {
        try {
            const res = await api.get('/ambulance/active-trip').catch(() => null);
            if (res?.success) setActiveTrip(res.data);
            else setActiveTrip(null);
        } catch (e) { console.error(e); }
    };

    const handleAcceptTrip = async (id) => {
        try {
            const res = await api.post(`/ambulance/trips/${id}/accept`);
            if (res.success) {
                await fetchActiveTrip();
                setActiveTab('active');
                refreshData();
            }
        } catch (err) {
            alert(err.response?.data?.message || 'Failed to accept trip');
        }
    };

    const handleUpdateStatus = async (status) => {
        if (!activeTrip) return;
        try {
            const res = await api.put(`/ambulance/trips/${activeTrip._id}/status`, { status });
            if (res.success) {
                if (status === 'Completed') setActiveTab('overview');
                refreshData();
            }
        } catch {
            alert('Update failed');
        }
    };

    // Elder connection handlers
    const handleAcceptElderRequest = async (reqId) => {
        try {
            const res = await api.post(`/ambulance/connection/elder-requests/${reqId}/accept`);
            if (res.success) { alert(res.message); refreshData(); }
        } catch (err) {
            alert(err.response?.data?.message || 'Failed to accept');
        }
    };

    const handleRejectElderRequest = async (reqId) => {
        try {
            const res = await api.delete(`/ambulance/connection/elder-requests/${reqId}/reject`);
            if (res.success) { refreshData(); }
        } catch (err) {
            alert(err.response?.data?.message || 'Failed to reject');
        }
    };

    const handleUnassignElder = async (elderId) => {
        if (!window.confirm('Are you sure you want to unassign this elder?')) return;
        try {
            const res = await api.delete(`/ambulance/connection/unassign-elder?elder_id=${elderId}`);
            if (res.success) { alert(res.message); refreshData(); }
        } catch (err) {
            alert(err.response?.data?.message || 'Failed to unassign');
        }
    };

    const handleAcceptElderSOS = async (sosId) => {
        try {
            const res = await api.post(`/ambulance/sos/${sosId}/accept-sos`);
            if (res.success) {
                // Immediately fetch the active trip before tab switch so the wizard renders
                await fetchActiveTrip();
                setActiveTab('active');
                refreshData();
            }
        } catch (err) {
            alert(err.response?.data?.message || 'Failed to accept SOS');
        }
    };

    const handleUpdatePrebookStatus = async (pbId, status) => {
        try {
            const res = await api.put(`/ambulance/prebook/${pbId}/status`, { status });
            if (res.success) { alert(res.message); refreshData(); }
        } catch (err) {
            alert(err.response?.data?.message || 'Update failed');
        }
    };

    const fetchProfile = async () => {
        try {
            const res = await api.get('/ambulance/profile');
            if (res.success) {
                const data = res.data;
                setProfileForm({
                    name: data.name || '',
                    phone: data.phone || '',
                    district: data.district || '',
                    place: data.place || '',
                    address: data.address || '',
                    vehicle_number: data.vehicle_number || '',
                    license_number: data.license_number || ''
                });
                setProfilePhotoPath(data.profile_photo);
                setIdProofPath(data.id_proof_path);
            }
        } catch (e) {
            console.error("Error fetching profile:", e);
        }
    };

    const handleProfileInputChange = (e) => {
        const { name, value } = e.target;
        let sanitizedValue = value;
        let error = "";

        if (name === "phone") {
            sanitizedValue = sanitizePhone(value);
            if (!validatePhone(sanitizedValue)) error = PHONE_ERROR_MESSAGE;
        } else if (name === "name") {
            sanitizedValue = sanitizeName(value);
            if (!validateName(sanitizedValue)) error = NAME_ERROR_MESSAGE;
        }

        setProfileForm(prev => ({ ...prev, [name]: sanitizedValue }));
        setRealTimeErrors(prev => ({ ...prev, [name]: error }));
    };

    const handleMainProfileUpdate = async () => {
        if (realTimeErrors.name || realTimeErrors.phone) {
            alert("Please fix validation errors before saving.");
            return;
        }
        try {
            const res = await api.put('/ambulance/profile', profileForm);
            if (res.success) {
                alert("Profile information updated successfully!");
                updateUser({ ...user, full_name: profileForm.name });
                fetchProfile();
            }
        } catch (e) {
            alert(e.response?.data?.message || "Update failed");
        }
    };

    const handleProfilePicChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setSelectedProfilePic(file);
            setProfilePicPreview(URL.createObjectURL(file));
        }
    };

    const handleSaveProfilePic = async () => {
        if (!selectedProfilePic) return;
        const formData = new FormData();
        formData.append('profile_picture', selectedProfilePic);
        try {
            const res = await api.put('/ambulance/update-profile-picture', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            if (res.success) {
                alert("Profile picture updated!");
                setProfilePhotoPath(res.data.profile_photo_path);
                setProfilePicPreview(null);
                setSelectedProfilePic(null);
                updateUser({ ...user, profile_pic: res.data.profile_photo_path });
            }
        } catch (e) {
            alert("Failed to upload profile picture");
        }
    };

    const handleIdProofChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setSelectedIdProof(file);
            setIdProofPreview(URL.createObjectURL(file));
        }
    };

    const handleSaveIdProof = async () => {
        if (!selectedIdProof) return;
        const formData = new FormData();
        formData.append('id_proof', selectedIdProof);
        try {
            const res = await api.put('/ambulance/update-id-proof', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            if (res.success) {
                alert("ID proof updated!");
                setIdProofPath(res.data.id_proof_path);
                setIdProofPreview(null);
                setSelectedIdProof(null);
            }
        } catch (e) {
            alert("Failed to upload ID proof");
        }
    };

    const handlePasswordUpdate = async () => {
        if (!passwordForm.newPassword || passwordForm.newPassword !== passwordForm.confirmPassword) {
            alert("Passwords do not match or are empty.");
            return;
        }
        try {
            const res = await api.put('/auth/change-password', { password: passwordForm.newPassword });
            if (res.success) {
                alert("Password updated successfully!");
                setPasswordForm({ newPassword: '', confirmPassword: '' });
            }
        } catch (e) {
            alert(e.response?.data?.message || "Failed to update password");
        }
    };

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    /* ─── Sidebar ──────────────────────────────────────────────── */
    const Sidebar = () => (
        <aside className="volunteer-sidebar">
            <div className="amb-sidebar-vehicle">
                <div className="amb-sidebar-icon">
                    <Siren size={22} />
                </div>
                <div>
                    <div className="amb-sidebar-name">{user?.name || 'Ambulance Driver'}</div>
                    <div className="amb-sidebar-sub">
                        <span className={`amb-status-dot ${stats.current_status !== 'Available' ? 'busy' : ''}`} />
                        {stats.current_status} · {user?.district || 'District'}
                    </div>
                </div>
            </div>

            <ul className="sidebar-nav">
                {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
                    <li key={id}>
                        <button
                            className={`sidebar-item ${activeTab === id ? 'active' : ''}`}
                            onClick={() => setActiveTab(id)}
                        >
                            <Icon size={17} />
                            {label}
                            {id === 'requests' && requests.length > 0 && (
                                <span className="vol-sos-sidebar-badge blink">{requests.length}</span>
                            )}
                            {id === 'elders' && (elderRequests.pending?.length > 0 || elderSosAlerts.length > 0) && (
                                <span className="vol-sos-sidebar-badge blink" style={{ background: '#ea580c' }}>
                                    {(elderRequests.pending?.length || 0) + elderSosAlerts.filter(s => !s.already_accepted).length}
                                </span>
                            )}
                            {id === 'prebookings' && prebookings.filter(p => p.status === 'Pending').length > 0 && (
                                <span className="vol-sos-sidebar-badge blink" style={{ background: '#ea580c' }}>
                                    {prebookings.filter(p => p.status === 'Pending').length}
                                </span>
                            )}
                            {id === 'active' && stats.active_trip_id && (
                                <span className="vol-sos-sidebar-badge" style={{ background: '#7c3aed' }}>1</span>
                            )}
                        </button>
                    </li>
                ))}
            </ul>

            <button className="sidebar-item logout-item" style={{ marginTop: 'auto' }} onClick={handleLogout}>
                <LogOut size={17} /> Logout
            </button>
        </aside>
    );

    /* ─── Pre-bookings Tab ──────────────────────────────────────── */
    const renderPreBookings = () => {
        const statusColor = (s) => {
            if (s === 'Confirmed') return { bg: '#dcfce7', color: '#16a34a', border: '#86efac' };
            if (s === 'Declined') return { bg: '#fee2e2', color: '#dc2626', border: '#fca5a5' };
            if (s === 'Completed') return { bg: '#dbeafe', color: '#1d4ed8', border: '#93c5fd' };
            return { bg: '#fef9c3', color: '#a16207', border: '#fde047' };
        };

        return (
            <div className="amb-fade-in">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 22 }}>
                    <CalendarClock size={22} style={{ color: '#ea580c' }} />
                    <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#1e293b', margin: 0 }}>
                        Elder Pre-bookings
                    </h2>
                    <span style={{ marginLeft: 'auto', fontSize: '0.78rem', color: '#64748b', fontWeight: 600 }}>
                        {prebookings.filter(p => p.status === 'Pending').length} pending
                    </span>
                </div>

                {prebookings.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '60px 20px', color: '#94a3b8', background: '#f8fafc', borderRadius: 16, border: '1.5px dashed #e2e8f0' }}>
                        <CalendarClock size={48} style={{ opacity: 0.2, display: 'block', margin: '0 auto 12px' }} />
                        <div style={{ fontWeight: 700, fontSize: '1rem' }}>No pre-bookings yet</div>
                        <div style={{ fontSize: '0.82rem', marginTop: 6 }}>Your connected elders haven't made any pre-bookings yet</div>
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                        {prebookings.map(pb => {
                            const sc = statusColor(pb.status);
                            const mapUrl = pb.pickup_lat && pb.pickup_lng
                                ? `https://www.google.com/maps?q=${pb.pickup_lat},${pb.pickup_lng}`
                                : null;
                            const dropMapUrl = pb.drop_lat && pb.drop_lng
                                ? `https://www.google.com/maps?q=${pb.drop_lat},${pb.drop_lng}`
                                : null;
                            return (
                                <div key={pb._id} style={{ background: '#fff', borderRadius: 16, border: `1.5px solid ${sc.border}`, boxShadow: '0 3px 12px rgba(0,0,0,.06)', overflow: 'hidden' }}>
                                    {/* Header */}
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 18px', background: sc.bg }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                            <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 4px rgba(0,0,0,.1)' }}>
                                                <CalendarClock size={18} style={{ color: sc.color }} />
                                            </div>
                                            <div>
                                                <div style={{ fontWeight: 800, fontSize: '0.9rem', color: '#1e293b' }}>{pb.name}</div>
                                                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{pb.elder_name !== pb.name ? pb.elder_name + ' · ' : ''}{pb.contact_number}</div>
                                            </div>
                                        </div>
                                        <span style={{ fontSize: '0.7rem', fontWeight: 800, padding: '4px 12px', borderRadius: 20, background: '#fff', color: sc.color, border: `1.5px solid ${sc.border}` }}>
                                            {pb.status}
                                        </span>
                                    </div>

                                    {/* Details Grid */}
                                    <div style={{ padding: '16px 18px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px 24px', fontSize: '0.83rem' }}>
                                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                                            <Clock size={13} style={{ color: '#64748b', marginTop: 2, flexShrink: 0 }} />
                                            <div>
                                                <div style={{ color: '#94a3b8', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>Pickup Date & Time</div>
                                                <div style={{ fontWeight: 700, color: '#1e293b' }}>{pb.pickup_date} at {pb.pickup_time}</div>
                                            </div>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                                            <Phone size={13} style={{ color: '#64748b', marginTop: 2, flexShrink: 0 }} />
                                            <div>
                                                <div style={{ color: '#94a3b8', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>Contact</div>
                                                <a href={`tel:${pb.contact_number}`} style={{ fontWeight: 700, color: '#1d4ed8', textDecoration: 'none' }}>{pb.contact_number}</a>
                                            </div>
                                        </div>
                                        <div style={{ gridColumn: '1/-1', display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                                            <MapPin size={13} style={{ color: '#16a34a', marginTop: 2, flexShrink: 0 }} />
                                            <div style={{ flex: 1 }}>
                                                <div style={{ color: '#94a3b8', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>Pickup Point</div>
                                                <div style={{ fontWeight: 600, color: '#1e293b' }}>{pb.pickup_place}</div>
                                                {mapUrl && (
                                                    <a href={mapUrl} target="_blank" rel="noreferrer"
                                                        style={{ fontSize: '0.72rem', color: '#1d4ed8', display: 'inline-flex', alignItems: 'center', gap: 3, marginTop: 3 }}>
                                                        <MapPin size={10} /> View on Google Maps
                                                    </a>
                                                )}
                                            </div>
                                        </div>
                                        <div style={{ gridColumn: '1/-1', display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                                            <MapPin size={13} style={{ color: '#e11d48', marginTop: 2, flexShrink: 0 }} />
                                            <div style={{ flex: 1 }}>
                                                <div style={{ color: '#94a3b8', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>Drop Point</div>
                                                <div style={{ fontWeight: 600, color: '#1e293b' }}>{pb.drop_place}</div>
                                                <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{pb.drop_address}</div>
                                                {dropMapUrl && (
                                                    <a href={dropMapUrl} target="_blank" rel="noreferrer"
                                                        style={{ fontSize: '0.72rem', color: '#1d4ed8', display: 'inline-flex', alignItems: 'center', gap: 3, marginTop: 3 }}>
                                                        <MapPin size={10} /> View on Google Maps
                                                    </a>
                                                )}
                                            </div>
                                        </div>
                                        {pb.need && (
                                            <div style={{ gridColumn: '1/-1', background: '#f8fafc', borderRadius: 8, padding: '8px 12px', fontSize: '0.8rem', color: '#475569' }}>
                                                <span style={{ fontWeight: 700, color: '#64748b' }}>Reason: </span>{pb.need}
                                            </div>
                                        )}
                                    </div>

                                    {/* Action Buttons */}
                                    <div style={{ padding: '0 18px 16px', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                        {pb.status === 'Pending' && (
                                            <>
                                                <button onClick={() => handleUpdatePrebookStatus(pb._id, 'Confirmed')}
                                                    style={{ display: 'flex', alignItems: 'center', gap: 5, background: '#16a34a', color: '#fff', border: 'none', borderRadius: 8, padding: '7px 14px', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}>
                                                    <CheckCircle size={14} /> Confirm
                                                </button>
                                                <button onClick={() => handleUpdatePrebookStatus(pb._id, 'Declined')}
                                                    style={{ display: 'flex', alignItems: 'center', gap: 5, background: '#fff1f2', color: '#e11d48', border: '1.5px solid #fecdd3', borderRadius: 8, padding: '7px 14px', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}>
                                                    <Trash2 size={14} /> Decline
                                                </button>
                                            </>
                                        )}
                                        {pb.status === 'Confirmed' && (
                                            <button onClick={() => handleUpdatePrebookStatus(pb._id, 'Completed')}
                                                style={{ display: 'flex', alignItems: 'center', gap: 5, background: '#1d4ed8', color: '#fff', border: 'none', borderRadius: 8, padding: '7px 16px', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}>
                                                <CheckCircle size={14} /> Mark Completed
                                            </button>
                                        )}
                                        {pb.elder_phone && (
                                            <a href={`tel:${pb.elder_phone}`}
                                                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#eff6ff', color: '#1d4ed8', border: '1.5px solid #bfdbfe', borderRadius: 8, padding: '7px 14px', fontWeight: 700, fontSize: '0.8rem', textDecoration: 'none' }}>
                                                <Phone size={14} /> Call Elder
                                            </a>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        );
    };

    /* ─── Accepted Bookings Tab ──────────────────────────────────────── */
    const renderAcceptedBookings = () => {
        const statusColor = (s) => {
            if (s === 'Confirmed') return { bg: '#dcfce7', color: '#16a34a', border: '#86efac' };
            if (s === 'Declined') return { bg: '#fee2e2', color: '#dc2626', border: '#fca5a5' };
            if (s === 'Completed') return { bg: '#dbeafe', color: '#1d4ed8', border: '#93c5fd' };
            return { bg: '#fef3c7', color: '#d97706', border: '#fde68a' }; // Pending
        };

        return (
            <div className="amb-fade-in">
                <div className="amb-section-header">
                    <div className="amb-section-title">Accepted Pre-bookings</div>
                    <button className="amb-refresh-btn" onClick={refreshData}>
                        <RefreshCcw size={14} /> Refresh
                    </button>
                </div>

                {acceptedBookings.length === 0 ? (
                    <div className="amb-empty">
                        <CheckCircle size={42} style={{ color: '#cbd5e1' }} />
                        <h3>No Accepted Bookings</h3>
                        <p>Pre-bookings that you have accepted will appear here until marked as completed.</p>
                    </div>
                ) : (
                    <div className="amb-queue-grid">
                        {acceptedBookings.map(pb => {
                            const sc = statusColor(pb.status);
                            return (
                                <div key={pb._id} className="amb-card" style={{ borderLeft: `4px solid ${sc.color}`, padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                        <div>
                                            <div style={{ fontWeight: 800, fontSize: '1.05rem', color: '#1e293b' }}>{pb.name}</div>
                                            <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: 2 }}>{pb.contact_number}</div>
                                        </div>
                                        <span style={{
                                            background: sc.bg, color: sc.color, border: `1px solid ${sc.border}`,
                                            padding: '4px 12px', borderRadius: 20, fontSize: '0.75rem', fontWeight: 800
                                        }}>
                                            {pb.status}
                                        </span>
                                    </div>

                                    <div style={{ background: '#f8fafc', borderRadius: 10, padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                            <CalendarClock size={16} color="#475569" style={{ flexShrink: 0 }} />
                                            <div>
                                                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>Pickup Date & Time</div>
                                                <div style={{ fontSize: '0.85rem', color: '#334155', fontWeight: 600 }}>{pb.pickup_date} at {pb.pickup_time}</div>
                                            </div>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                                            <MapPin size={16} color="#dc2626" style={{ flexShrink: 0, marginTop: 2 }} />
                                            <div>
                                                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>From (Pickup)</div>
                                                <div style={{ fontSize: '0.85rem', color: '#334155', fontWeight: 600 }}>{pb.pickup_place}</div>
                                            </div>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                                            <Navigation size={16} color="#16a34a" style={{ flexShrink: 0, marginTop: 2 }} />
                                            <div>
                                                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>To (Drop)</div>
                                                <div style={{ fontSize: '0.85rem', color: '#334155', fontWeight: 600 }}>{pb.drop_place}</div>
                                                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{pb.drop_address}</div>
                                            </div>
                                        </div>
                                    </div>

                                    {pb.status === 'Confirmed' && (
                                        <div style={{ display: 'flex', gap: 10, marginTop: 'auto', paddingTop: 10, borderTop: '1px solid #f1f5f9' }}>
                                            <button
                                                style={{ flex: 1, background: '#1d4ed8', color: '#fff', border: 'none', padding: '10px', borderRadius: 8, fontWeight: 700, cursor: 'pointer' }}
                                                onClick={() => handleUpdatePrebookStatus(pb._id, 'Completed')}
                                            >
                                                Mark Completed
                                            </button>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        );
    };

    /* ─── Overview Tab ─────────────────────────────────────────── */
    const renderOverview = () => (
        <div className="amb-fade-in">
            {/* Stat cards */}
            <div className="amb-stat-grid">
                <div className="amb-stat-card">
                    <div>
                        <div className="amb-stat-label">Current Status</div>
                        <div className="amb-stat-value" style={{ color: stats.current_status === 'Available' ? '#16a34a' : '#dc2626', fontSize: '1.1rem' }}>
                            {stats.current_status}
                        </div>
                    </div>
                    <div className={`amb-stat-icon ${stats.current_status === 'Available' ? 'icon-green' : 'icon-red'}`}>
                        <Car size={20} />
                    </div>
                </div>
                <div className="amb-stat-card">
                    <div>
                        <div className="amb-stat-label">Active Trip</div>
                        <div className="amb-stat-value" style={{ fontSize: '1rem' }}>
                            {stats.active_trip_id ? 'ON MISSION' : 'STANDBY'}
                        </div>
                    </div>
                    <div className="amb-stat-icon icon-indigo">
                        <Navigation size={20} />
                    </div>
                </div>
                <div className="amb-stat-card">
                    <div>
                        <div className="amb-stat-label">Trips Today</div>
                        <div className="amb-stat-value">{stats.today_requests}</div>
                    </div>
                    <div className="amb-stat-icon icon-amber">
                        <Activity size={20} />
                    </div>
                </div>
                <div className="amb-stat-card">
                    <div>
                        <div className="amb-stat-label">Total Completed</div>
                        <div className="amb-stat-value">{stats.total_trips}</div>
                    </div>
                    <div className="amb-stat-icon icon-purple">
                        <TrendingUp size={20} />
                    </div>
                </div>
                <div className="amb-stat-card" style={{ cursor: 'pointer' }} onClick={() => setActiveTab('elders')}>
                    <div>
                        <div className="amb-stat-label">Elder Requests</div>
                        <div className="amb-stat-value" style={{ color: stats.pending_elder_requests > 0 ? '#ea580c' : '#64748b' }}>
                            {stats.pending_elder_requests > 0 ? `${stats.pending_elder_requests} Pending` : elderRequests.active?.length > 0 ? 'Connected' : '0'}
                        </div>
                    </div>
                    <div className="amb-stat-icon" style={{ background: '#fff7ed', color: '#ea580c' }}>
                        <Users size={20} />
                    </div>
                </div>
            </div>

            {/* Content grid */}
            <div className="amb-overview-grid">
                {/* Pending dispatches table */}
                <div className="amb-card">
                    <div className="amb-card-title">
                        <AlertCircle size={18} style={{ color: '#dc2626' }} /> Pending Nearby Dispatches
                    </div>
                    <div className="amb-table-wrap">
                        <table className="amb-table">
                            <thead>
                                <tr>
                                    <th>Type</th>
                                    <th>Patient / Location</th>
                                    <th>Status</th>
                                    <th>Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {requests.slice(0, 5).map(req => (
                                    <tr key={req._id}>
                                        <td>
                                            <span className={`amb-badge ${req.type === 'SOS Alert' ? 'amb-badge-sos' : 'amb-badge-hospital'}`}>
                                                {req.type}
                                            </span>
                                        </td>
                                        <td>
                                            <div style={{ fontWeight: 700 }}>{req.patient_name || 'Emergency Pickup'}</div>
                                            <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>{req.pickup_location}</div>
                                        </td>
                                        <td><span className="amb-badge amb-badge-pending">Pending</span></td>
                                        <td>
                                            <button className="amb-accept-btn" onClick={() => handleAcceptTrip(req._id)}>Accept</button>
                                        </td>
                                    </tr>
                                ))}
                                {requests.length === 0 && (
                                    <tr>
                                        <td colSpan="4" style={{ textAlign: 'center', padding: '36px', color: '#94a3b8', fontSize: '0.85rem' }}>
                                            No pending requests in your area.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* MDT Info panel */}
                <div className="amb-mdt-panel">
                    <div className="amb-mdt-title">MDT System Info</div>
                    <div className="amb-mdt-row">
                        <div className="amb-mdt-row-label">Central Frequency</div>
                        <div className="amb-mdt-row-value">144.800 MHz</div>
                    </div>
                    <div className="amb-mdt-row">
                        <div className="amb-mdt-row-label">Encrypted Uplink</div>
                        <div className="amb-mdt-row-value connected">● Connected</div>
                    </div>
                    <div className="amb-mdt-row">
                        <div className="amb-mdt-row-label">Fleet ID</div>
                        <div className="amb-mdt-row-value" style={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>
                            AMB-KL-42-8800
                        </div>
                    </div>
                    <div className="amb-mdt-quote">
                        "Always prioritize safety. Ensure siren protocols are followed in residential zones."
                    </div>
                </div>
            </div>
        </div>
    );

    /* ─── Elder Users Tab ──────────────────────────────────────── */
    const renderElderUsers = () => (
        <div className="amb-fade-in">
            <div className="amb-section-header">
                <div className="amb-section-title">Elder Users</div>
                <button className="amb-refresh-btn" onClick={refreshData}>
                    <RefreshCcw size={14} /> Refresh
                </button>
            </div>

            {/* SOS Alerts from connected elder */}
            {elderSosAlerts.length > 0 && (
                <div style={{ marginBottom: 24 }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#dc2626', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Bell size={14} /> SOS Alert from Your Elder
                    </div>
                    {elderSosAlerts.map(sos => (
                        <div key={sos._id} className="amb-request-card sos" style={{ marginBottom: 12 }}>
                            <div className="amb-request-card-header">
                                <span className="amb-badge amb-badge-sos">🚨 SOS Alert</span>
                                <span className="amb-request-time">
                                    <Clock size={12} />
                                    {new Date(sos.triggered_at).toLocaleTimeString()}
                                </span>
                            </div>
                            <div className="amb-request-name">{sos.patient_name}</div>
                            <div className="amb-request-location">
                                <MapPin size={14} style={{ color: '#dc2626', flexShrink: 0 }} />
                                {sos.location}
                            </div>
                            {sos.phone && (
                                <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: 6 }}>
                                    <Phone size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                                    <a href={`tel:${sos.phone}`} style={{ color: '#2563eb', textDecoration: 'none' }}>{sos.phone}</a>
                                </div>
                            )}
                            <div className="amb-request-actions" style={{ marginTop: 12 }}>
                                {sos.already_accepted ? (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#16a34a', fontWeight: 700, fontSize: '0.85rem' }}>
                                        <CheckCircle size={16} /> Accepted - {sos.trip_status}
                                        <button className="amb-mission-btn amb-btn-reached" style={{ marginLeft: 'auto' }} onClick={async () => { await fetchActiveTrip(); setActiveTab('active'); }}>
                                            View Mission
                                        </button>
                                    </div>
                                ) : (
                                    <button className="amb-btn-accept-full" onClick={() => handleAcceptElderSOS(sos._id)}>
                                        🚑 Accept SOS
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Connected Elders */}
            {elderRequests.active?.length > 0 && (
                <div style={{ marginBottom: 24 }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#16a34a', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span>✓ Connected Elders</span>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', background: '#f1f5f9', padding: '2px 10px', borderRadius: 20, display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ color: elderRequests.active.length >= 5 ? '#dc2626' : '#16a34a', fontWeight: 900 }}>{elderRequests.active.length}</span>
                            <span style={{ color: '#94a3b8' }}>/5 slots</span>
                            {[...Array(5)].map((_, i) => (
                                <span key={i} style={{ width: 8, height: 8, borderRadius: '50%', background: i < elderRequests.active.length ? '#16a34a' : '#e2e8f0', display: 'inline-block' }} />
                            ))}
                        </span>
                    </div>
                    {elderRequests.active.map(elder => (
                        <div key={elder._id} className="amb-card" style={{ borderLeft: '4px solid #16a34a', padding: 20, marginBottom: 12 }}>
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
                                <div style={{ width: 48, height: 48, borderRadius: '50%', background: '#dcfce7', color: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.3rem', fontWeight: 900, flexShrink: 0 }}>
                                    {elder.name?.charAt(0)?.toUpperCase() || 'E'}
                                </div>
                                <div style={{ flex: 1 }}>
                                    <div style={{ fontWeight: 800, fontSize: '1rem', color: '#1e293b' }}>{elder.name}</div>
                                    <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: 2 }}>
                                        <MapPin size={11} style={{ verticalAlign: 'middle', marginRight: 3 }} />
                                        {elder.place}, {elder.district}
                                    </div>
                                    {elder.chronic_conditions && (
                                        <div style={{ fontSize: '0.75rem', color: '#dc2626', marginTop: 4, background: '#fef2f2', padding: '2px 8px', borderRadius: 6, display: 'inline-block' }}>
                                            ⚕ {elder.chronic_conditions}
                                        </div>
                                    )}
                                    <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: 6 }}>
                                        Connected since {elder.accepted_at ? new Date(elder.accepted_at).toLocaleDateString() : '-'}
                                    </div>
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-end' }}>
                                    {elder.has_active_sos && (
                                        <span className="amb-badge amb-badge-sos blink">🚨 Active SOS</span>
                                    )}
                                    <a href={`tel:${elder.phone}`} className="amb-btn-accept-full" style={{ textDecoration: 'none', padding: '8px 14px', fontSize: '0.8rem' }}>
                                        <Phone size={13} /> {elder.phone}
                                    </a>
                                    <button
                                        className="amb-btn-decline-full"
                                        style={{ display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'center' }}
                                        onClick={() => handleUnassignElder(elder.elder_id)}
                                    >
                                        <Link2Off size={13} /> Unassign
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Pending Requests */}
            {elderRequests.pending?.length > 0 && (
                <div>
                    <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#b45309', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 10 }}>
                        ⏳ Pending Connection Requests
                    </div>
                    {elderRequests.pending.map(req => (
                        <div key={req._id} className="amb-card" style={{ borderLeft: '4px solid #f59e0b', padding: 20, marginBottom: 12 }}>
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
                                <div style={{ width: 48, height: 48, borderRadius: '50%', background: '#fef3c7', color: '#b45309', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.3rem', fontWeight: 900, flexShrink: 0 }}>
                                    {req.name?.charAt(0)?.toUpperCase() || 'E'}
                                </div>
                                <div style={{ flex: 1 }}>
                                    <div style={{ fontWeight: 800, fontSize: '1rem', color: '#1e293b' }}>{req.name}</div>
                                    <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: 2 }}>
                                        <MapPin size={11} style={{ verticalAlign: 'middle', marginRight: 3 }} />
                                        {req.place}, {req.district}
                                    </div>
                                    {req.chronic_conditions && (
                                        <div style={{ fontSize: '0.75rem', color: '#dc2626', marginTop: 4, background: '#fef2f2', padding: '2px 8px', borderRadius: 6, display: 'inline-block' }}>
                                            ⚕ {req.chronic_conditions}
                                        </div>
                                    )}
                                    <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: 6 }}>
                                        Requested {req.requested_at ? new Date(req.requested_at).toLocaleString() : '-'}
                                    </div>
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                    <button
                                        className="amb-btn-accept-full"
                                        style={{ padding: '8px 16px', fontSize: '0.8rem' }}
                                        onClick={() => handleAcceptElderRequest(req._id)}
                                    >
                                        <Link2 size={13} /> Accept
                                    </button>
                                    <button
                                        className="amb-btn-decline-full"
                                        style={{ display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'center' }}
                                        onClick={() => handleRejectElderRequest(req._id)}
                                    >
                                        Decline
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Empty state */}
            {elderRequests.pending?.length === 0 && elderRequests.active?.length === 0 && elderSosAlerts.length === 0 && (
                <div className="amb-empty">
                    <Users size={42} style={{ color: '#cbd5e1' }} />
                    <h3>No Elder Connections</h3>
                    <p>When elderly users send you a connection request, it will appear here. You can accept and be their designated ambulance.</p>
                </div>
            )}
        </div>
    );

    /* ─── Alert Queue Tab ──────────────────────────────────────── */
    const renderRequests = () => (
        <div className="amb-fade-in">
            <div className="amb-section-header">
                <div className="amb-section-title">Available Dispatches</div>
                <button className="amb-refresh-btn" onClick={refreshData}>
                    <RefreshCcw size={14} /> Refresh
                </button>
            </div>

            {requests.length === 0 ? (
                <div className="amb-empty">
                    <Activity size={42} style={{ color: '#cbd5e1' }} />
                    <h3>Queue is Clear</h3>
                    <p>All emergencies are currently being handled.</p>
                </div>
            ) : (
                <div className="amb-queue-grid">
                    {requests.map(req => (
                        <div key={req._id} className={`amb-request-card ${req.type === 'SOS Alert' ? 'sos' : ''}`}>
                            <div className="amb-request-card-header">
                                <span className={`amb-badge ${req.type === 'SOS Alert' ? 'amb-badge-sos' : 'amb-badge-hospital'}`}>
                                    {req.type}
                                </span>
                                <span className="amb-request-time">
                                    <Clock size={12} />
                                    {new Date(req.created_at).toLocaleTimeString()}
                                </span>
                            </div>
                            <div className="amb-request-name">{req.patient_name || 'Emergency Unit Required'}</div>
                            <div className="amb-request-location">
                                <MapPin size={14} style={{ color: '#dc2626', flexShrink: 0 }} />
                                {req.pickup_location}
                            </div>
                            <div className="amb-request-actions">
                                <button className="amb-btn-accept-full" onClick={() => handleAcceptTrip(req._id)}>
                                    Accept Dispatch
                                </button>
                                <button className="amb-btn-decline-full">Decline</button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );

    /* ─── Active Mission Tab ───────────────────────────────────── */
    const renderActiveTrip = () => {
        if (!activeTrip) return (
            <div className="amb-fade-in" style={{ textAlign: 'center', padding: '80px 20px' }}>
                <Navigation size={64} style={{ color: '#e2e8f0', margin: '0 auto 16px' }} />
                <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#94a3b8' }}>No Active Mission</h2>
                <p style={{ color: '#cbd5e1', fontSize: '0.875rem', maxWidth: 280, margin: '8px auto 0' }}>
                    Accept a request from the queue to start your dispatch sequence.
                </p>
                <button className="amb-view-queue-btn" onClick={() => setActiveTab('requests')}>
                    View Alert Queue
                </button>
            </div>
        );

        const stages = ['Assigned', 'On the Way', 'Reached', 'Completed'];
        const currentIdx = stages.indexOf(activeTrip.status);
        const progress = ((currentIdx + 1) / stages.length) * 100;

        return (
            <div className="amb-fade-in">
                <div className="amb-mission-card">
                    <div style={{ display: 'flex', alignItems: 'center', marginBottom: 16 }}>
                        <span className="amb-live-badge">
                            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#fff', display: 'inline-block' }} />
                            Live Mission
                        </span>
                        <span className="amb-trip-id">TRIP_ID: {activeTrip._id.slice(-8).toUpperCase()}</span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 24 }}>
                        <div style={{ flex: 1 }}>
                            <h1 className="amb-mission-patient">{activeTrip.patient_name || 'Emergency Patient'}</h1>
                            <div className="amb-mission-detail">
                                <MapPin size={18} style={{ color: '#dc2626', flexShrink: 0, marginTop: 2 }} />
                                <div>
                                    <div className="amb-mission-detail-label">Pickup Point</div>
                                    <div className="amb-mission-detail-val">{activeTrip.pickup_location}</div>
                                </div>
                            </div>
                            <div className="amb-mission-detail">
                                <Phone size={18} style={{ color: '#4ade80', flexShrink: 0, marginTop: 2 }} />
                                <div>
                                    <div className="amb-mission-detail-label">Patient Contact</div>
                                    <div className="amb-mission-detail-val">{activeTrip.contact || '+91 98765 43210'}</div>
                                </div>
                            </div>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                            <div>
                                <div className="amb-mission-status-label">Current Status</div>
                                <div className="amb-mission-status-val">{activeTrip.status.toUpperCase()}</div>
                            </div>
                            <div className="amb-mission-actions" style={{ flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                                {activeTrip.status === 'Assigned' && <button className="amb-mission-btn amb-btn-enroute" onClick={() => handleUpdateStatus('On the Way')}>Start En Route</button>}
                                {activeTrip.status === 'On the Way' && <button className="amb-mission-btn amb-btn-reached" onClick={() => handleUpdateStatus('Reached')}>Mark Reached</button>}
                                {activeTrip.status === 'Reached' && <button className="amb-mission-btn amb-btn-complete" onClick={() => handleUpdateStatus('Completed')}>Finish Trip</button>}
                            </div>
                        </div>
                    </div>

                    {/* Progress bar */}
                    <div className="amb-progress-wrap">
                        <div className="amb-progress-track">
                            <div className="amb-progress-fill" style={{ width: `${progress}%` }} />
                        </div>
                        <div className="amb-progress-labels">
                            {stages.map((s, i) => (
                                <div key={s} className={`amb-progress-step ${i <= currentIdx ? 'done' : ''}`}>{s}</div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* GPS placeholder */}
                <div className="amb-gps-panel">
                    <Navigation size={40} style={{ position: 'relative', zIndex: 1 }} />
                    <div className="amb-gps-label" style={{ position: 'relative', zIndex: 1 }}>GPS Systems Active</div>
                    <div className="amb-gps-sub" style={{ position: 'relative', zIndex: 1 }}>Optimizing route via Central Medical Corridor</div>
                </div>
            </div>
        );
    };

    /* ─── Trip Logs / History Tab ──────────────────────────────── */
    const renderHistory = () => (
        <div className="amb-fade-in">
            <div className="amb-section-header">
                <div className="amb-section-title">Mission History</div>
                <button className="amb-refresh-btn" onClick={refreshData}>
                    <RefreshCcw size={14} /> Refresh
                </button>
            </div>
            <div className="amb-card">
                <div className="amb-table-wrap">
                    <table className="amb-table">
                        <thead>
                            <tr>
                                <th>Completed Date</th>
                                <th>Patient Name</th>
                                <th>Emergency Type</th>
                                <th>Pickup Point</th>
                                <th>Result</th>
                            </tr>
                        </thead>
                        <tbody>
                            {history.map(item => (
                                <tr key={item._id}>
                                    <td style={{ fontFamily: 'monospace', fontSize: '0.78rem' }}>
                                        {new Date(item.completed_at).toLocaleString()}
                                    </td>
                                    <td style={{ fontWeight: 700 }}>{item.patient_name || 'Emergency Pickup'}</td>
                                    <td>
                                        <span className={`amb-badge ${item.type === 'SOS Alert' ? 'amb-badge-sos' : 'amb-badge-hospital'}`}>
                                            {item.type}
                                        </span>
                                    </td>
                                    <td style={{ fontSize: '0.82rem' }}>{item.pickup_location}</td>
                                    <td><span className="amb-badge amb-badge-success">Success</span></td>
                                </tr>
                            ))}
                            {history.length === 0 && (
                                <tr>
                                    <td colSpan="5" style={{ textAlign: 'center', padding: '48px', color: '#94a3b8', fontSize: '0.85rem' }}>
                                        No completed missions yet.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );

    /* ─── Profile Tab ─────────────────────────────────────────── */
    const renderProfile = () => (
        <div className="amb-fade-in">
            <div className="amb-section-header">
                <div className="amb-section-title">My Profile</div>
                <button className="amb-refresh-btn" onClick={() => setActiveTab('Settings')}>
                    <Settings size={14} /> Edit Profile
                </button>
            </div>

            <div className="profile-view-container" style={{
                background: '#fff', borderRadius: 20, border: '1.5px solid #f1f5f9',
                boxShadow: '0 4px 20px rgba(0,0,0,0.05)', overflow: 'hidden'
            }}>
                <div style={{ height: 120, background: 'linear-gradient(135deg, #0f172a 0%, #334155 100%)', position: 'relative' }}>
                    <div style={{
                        position: 'absolute', bottom: -50, left: 40,
                        width: 100, height: 100, borderRadius: '50%',
                        border: '4px solid #fff', background: '#f8fafc',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        overflow: 'hidden', boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                    }}>
                        {profilePhotoPath ? (
                            <img src={buildUrl(profilePhotoPath)} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        ) : (
                            <User size={40} style={{ color: '#cbd5e1' }} />
                        )}
                    </div>
                </div>

                <div style={{ padding: '70px 40px 40px' }}>
                    <div style={{ marginBottom: 30 }}>
                        <h2 style={{ fontSize: '1.5rem', fontWeight: 900, color: '#1e293b', margin: 0 }}>{profileForm.name}</h2>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 5 }}>
                            <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Ambulance Unit Representative</span>
                            <span style={{ height: 4, width: 4, borderRadius: '50%', background: '#cbd5e1' }} />
                            <span style={{ fontSize: '0.85rem', color: '#16a34a', fontWeight: 700 }}>{stats.current_status}</span>
                        </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 30 }}>
                        <div className="profile-info-group">
                            <label style={{ fontSize: '0.75rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', marginBottom: 12, display: 'block' }}>Primary Details</label>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                                <div style={{ display: 'flex', gap: 12 }}>
                                    <div style={{ width: 36, height: 36, borderRadius: 10, background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>
                                        <Phone size={16} />
                                    </div>
                                    <div>
                                        <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600 }}>Phone Number</div>
                                        <div style={{ fontSize: '0.9rem', color: '#334155', fontWeight: 700 }}>{profileForm.phone}</div>
                                    </div>
                                </div>
                                <div style={{ display: 'flex', gap: 12 }}>
                                    <div style={{ width: 36, height: 36, borderRadius: 10, background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>
                                        <MapPin size={16} />
                                    </div>
                                    <div>
                                        <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600 }}>Service Location</div>
                                        <div style={{ fontSize: '0.9rem', color: '#334155', fontWeight: 700 }}>{profileForm.place}, {profileForm.district}</div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="profile-info-group">
                            <label style={{ fontSize: '0.75rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', marginBottom: 12, display: 'block' }}>Vehicle Info</label>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                                <div style={{ display: 'flex', gap: 12 }}>
                                    <div style={{ width: 36, height: 36, borderRadius: 10, background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>
                                        <Car size={16} />
                                    </div>
                                    <div>
                                        <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600 }}>Vehicle Number</div>
                                        <div style={{ fontSize: '0.9rem', color: '#334155', fontWeight: 700 }}>{profileForm.vehicle_number || 'Not Linked'}</div>
                                    </div>
                                </div>
                                <div style={{ display: 'flex', gap: 12 }}>
                                    <div style={{ width: 36, height: 36, borderRadius: 10, background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>
                                        <ShieldCheck size={16} />
                                    </div>
                                    <div>
                                        <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600 }}>Commercial License</div>
                                        <div style={{ fontSize: '0.9rem', color: '#334155', fontWeight: 700 }}>{profileForm.license_number || 'Awaiting Sync'}</div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="profile-info-group">
                            <label style={{ fontSize: '0.75rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', marginBottom: 12, display: 'block' }}>Documentation</label>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                    <div style={{ width: 36, height: 36, borderRadius: 10, background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>
                                        <FileText size={16} />
                                    </div>
                                    <div style={{ flex: 1 }}>
                                        <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600 }}>Verification ID Proof</div>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                                            <span style={{ fontSize: '0.85rem', color: idProofPath ? '#16a34a' : '#ea580c', fontWeight: 700 }}>
                                                {idProofPath ? '✓ Verified Document' : '! Missing Document'}
                                            </span>
                                            {idProofPath && (
                                                <button onClick={() => setShowIdProofModal(true)} style={{ background: 'none', border: 'none', color: '#2563eb', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', padding: 0 }}>
                                                    View Document
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );

    /* ─── Settings Tab ───────────────────────────────────────── */
    const renderSettings = () => (
        <div className="amb-fade-in">
            <div className="amb-section-header">
                <div className="amb-section-title">Account Settings</div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 350px', gap: 24, alignItems: 'start' }}>
                <div className="settings-main-column" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                    <div className="amb-card" style={{ padding: 24 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
                            <User size={20} style={{ color: '#6366f1' }} />
                            <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#1e293b' }}>Primary Information</h3>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                            <div className="input-field">
                                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b', marginBottom: 8, display: 'block' }}>Full Name</label>
                                <input
                                    type="text"
                                    name="name"
                                    className={`amb-input ${realTimeErrors.name ? 'error' : ''}`}
                                    value={profileForm.name}
                                    onChange={handleProfileInputChange}
                                    placeholder="Representative Name"
                                    style={{ width: '100%', padding: '10px 14px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: '0.9rem' }}
                                />
                                {realTimeErrors.name && <span style={{ color: '#dc2626', fontSize: '0.7rem', marginTop: 4, display: 'block' }}>{realTimeErrors.name}</span>}
                            </div>
                            <div className="input-field">
                                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b', marginBottom: 8, display: 'block' }}>Phone Number</label>
                                <input
                                    type="text"
                                    name="phone"
                                    className={`amb-input ${realTimeErrors.phone ? 'error' : ''}`}
                                    value={profileForm.phone}
                                    onChange={handleProfileInputChange}
                                    placeholder="Contact Phone"
                                    style={{ width: '100%', padding: '10px 14px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: '0.9rem' }}
                                />
                                {realTimeErrors.phone && <span style={{ color: '#dc2626', fontSize: '0.7rem', marginTop: 4, display: 'block' }}>{realTimeErrors.phone}</span>}
                            </div>
                            <div className="input-field">
                                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b', marginBottom: 8, display: 'block' }}>District</label>
                                <select
                                    name="district"
                                    className="amb-input"
                                    value={profileForm.district}
                                    onChange={handleProfileInputChange}
                                    style={{ width: '100%', padding: '10px 14px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: '0.9rem', background: '#fff' }}
                                >
                                    <option value="">Select District</option>
                                    {KERALA_DISTRICTS_LIST.map(d => <option key={d} value={d}>{d}</option>)}
                                </select>
                            </div>
                            <div className="input-field">
                                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b', marginBottom: 8, display: 'block' }}>Place</label>
                                <input
                                    type="text"
                                    name="place"
                                    className="amb-input"
                                    value={profileForm.place}
                                    onChange={handleProfileInputChange}
                                    placeholder="City/Village"
                                    style={{ width: '100%', padding: '10px 14px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: '0.9rem' }}
                                />
                            </div>
                            <div className="input-field" style={{ gridColumn: '1/-1' }}>
                                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b', marginBottom: 8, display: 'block' }}>Contact Address</label>
                                <textarea
                                    name="address"
                                    className="amb-input"
                                    value={profileForm.address}
                                    onChange={handleProfileInputChange}
                                    placeholder="Full street address..."
                                    style={{ width: '100%', padding: '10px 14px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: '0.9rem', minHeight: 80, resize: 'vertical' }}
                                />
                            </div>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 24 }}>
                            <button onClick={handleMainProfileUpdate} className="amb-btn-primary" style={{ padding: '10px 24px' }}>
                                Save Profile Changes
                            </button>
                        </div>
                    </div>

                    <div className="amb-card" style={{ padding: 24 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
                            <ShieldCheck size={20} style={{ color: '#10b981' }} />
                            <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#1e293b' }}>Security Settings</h3>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                            <div className="input-field" style={{ position: 'relative' }}>
                                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b', marginBottom: 8, display: 'block' }}>New Password</label>
                                <input
                                    type={showNewPassword ? "text" : "password"}
                                    className="amb-input"
                                    placeholder="••••••••"
                                    value={passwordForm.newPassword}
                                    onChange={(e) => setPasswordForm(p => ({ ...p, newPassword: e.target.value }))}
                                    style={{ width: '100%', padding: '10px 40px 10px 14px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: '0.9rem' }}
                                />
                                <button
                                    onClick={() => setShowNewPassword(!showNewPassword)}
                                    style={{ position: 'absolute', right: 12, top: 38, border: 'none', background: 'none', color: '#94a3b8', cursor: 'pointer' }}
                                >
                                    {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                </button>
                            </div>
                            <div className="input-field" style={{ position: 'relative' }}>
                                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b', marginBottom: 8, display: 'block' }}>Confirm Password</label>
                                <input
                                    type={showConfirmPassword ? "text" : "password"}
                                    className="amb-input"
                                    placeholder="••••••••"
                                    value={passwordForm.confirmPassword}
                                    onChange={(e) => setPasswordForm(p => ({ ...p, confirmPassword: e.target.value }))}
                                    style={{ width: '100%', padding: '10px 40px 10px 14px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: '0.9rem' }}
                                />
                                <button
                                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                    style={{ position: 'absolute', right: 12, top: 38, border: 'none', background: 'none', color: '#94a3b8', cursor: 'pointer' }}
                                >
                                    {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                </button>
                            </div>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 24 }}>
                            <button onClick={handlePasswordUpdate} className="amb-btn-primary" style={{ padding: '10px 24px', background: '#0f172a' }}>
                                Update Password
                            </button>
                        </div>
                    </div>
                </div>

                <div className="settings-sidebar-column" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                    <div className="amb-card" style={{ padding: 24, textAlign: 'center' }}>
                        <div style={{
                            width: 120, height: 120, borderRadius: '50%', background: '#f8fafc',
                            margin: '0 auto 16px', border: '3px solid #f1f5f9', overflow: 'hidden',
                            display: 'flex', alignItems: 'center', justifyContent: 'center'
                        }}>
                            {profilePicPreview ? (
                                <img src={profilePicPreview} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : profilePhotoPath ? (
                                <img src={buildUrl(profilePhotoPath)} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : (
                                <User size={50} style={{ color: '#cbd5e1' }} />
                            )}
                        </div>
                        <h4 style={{ margin: '0 0 4px', fontSize: '1rem', fontWeight: 800, color: '#1e293b' }}>Unit Photo</h4>
                        <p style={{ margin: '0 0 16px', fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>HQ or Representative photo</p>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                            <input type="file" id="pic-upload" hidden accept="image/*" onChange={handleProfilePicChange} />
                            <label htmlFor="pic-upload" style={{
                                width: '100%', padding: '8px', borderRadius: 8, border: '1.5px solid #e2e8f0',
                                fontSize: '0.8rem', fontWeight: 700, color: '#475569', cursor: 'pointer',
                                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, background: '#fff'
                            }}>
                                <Camera size={14} /> {selectedProfilePic ? 'Change Photo' : 'Select Photo'}
                            </label>
                            {selectedProfilePic && (
                                <button onClick={handleSaveProfilePic} style={{
                                    width: '100%', padding: '8px', borderRadius: 8, border: 'none',
                                    fontSize: '0.8rem', fontWeight: 700, color: '#fff', cursor: 'pointer',
                                    background: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
                                }}>
                                    <CheckCircle size={14} /> Save Photo
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="amb-card" style={{ padding: 24 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                            <FileText size={18} style={{ color: '#ea580c' }} />
                            <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#1e293b' }}>ID Proof</h4>
                        </div>
                        <div style={{
                            width: '100%', height: 160, borderRadius: 12, background: '#f8fafc',
                            overflow: 'hidden', border: '1.5px dashed #e2e8f0', marginBottom: 16,
                            display: 'flex', alignItems: 'center', justifyContent: 'center'
                        }}>
                            {idProofPreview ? (
                                <img src={idProofPreview} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : idProofPath ? (
                                <img src={buildUrl(idProofPath)} alt="ID Proof" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : (
                                <div style={{ textAlign: 'center', padding: 20 }}>
                                    <FileText size={32} style={{ color: '#cbd5e1', marginBottom: 8 }} />
                                    <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 600 }}>Commercial License or ID</div>
                                </div>
                            )}
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                            <input type="file" id="id-upload" hidden accept="image/*" onChange={handleIdProofChange} />
                            <label htmlFor="id-upload" style={{
                                width: '100%', padding: '8px', borderRadius: 8, border: '1.5px solid #e2e8f0',
                                fontSize: '0.8rem', fontWeight: 700, color: '#475569', cursor: 'pointer',
                                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, background: '#fff'
                            }}>
                                <FileText size={14} /> {selectedIdProof ? 'Change Document' : 'Upload Document'}
                            </label>
                            {selectedIdProof && (
                                <button onClick={handleSaveIdProof} style={{
                                    width: '100%', padding: '8px', borderRadius: 8, border: 'none',
                                    fontSize: '0.8rem', fontWeight: 700, color: '#fff', cursor: 'pointer',
                                    background: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
                                }}>
                                    <CheckCircle size={14} /> Save ID Document
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );

    /* ─── Dashboard Shell ──────────────────────────────────────── */
    const renderDashboard = () => {
        if (loading) return (
            <div className="amb-loading">
                <div className="amb-spinner" />
                <p style={{ color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase', fontSize: '0.78rem', letterSpacing: '0.1em' }}>
                    Syncing with Central Dispatch...
                </p>
            </div>
        );

        if (error === 'pending') return (
            <div className="amb-error-wrap">
                <div className="amb-error-card">
                    <div className="amb-error-icon">
                        <ShieldAlert size={36} />
                    </div>
                    <h1>Verification Required</h1>
                    <p>
                        Your ambulance unit is currently undergoing administrative verification.
                        Please wait while we finalize your credentials.
                    </p>
                    <div className="amb-error-actions">
                        <button className="amb-btn-primary" onClick={refreshData}>
                            <RefreshCcw size={16} /> Refresh Status
                        </button>
                        <button className="amb-logout-link" onClick={handleLogout}>Logout &amp; Exit</button>
                    </div>
                </div>
            </div>
        );

        const tabHeader = NAV_ITEMS.find(n => n.id === activeTab);

        return (
            <div className="volunteer-layout" id="dashboard">
                <Sidebar />
                <main className="volunteer-main-content">
                    <div style={{
                        background: '#fff',
                        borderRadius: 18,
                        padding: '20px 24px',
                        marginBottom: 20,
                        border: '1.5px solid #f1f5f9',
                        boxShadow: '0 4px 16px rgba(0,0,0,.04)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 12
                    }}>
                        <div>
                            <h1 style={{ fontSize: '1.35rem', fontWeight: 900, color: '#1e293b', margin: 0 }}>
                                {tabHeader?.label || 'Dashboard'}
                            </h1>
                            <p style={{ fontSize: '0.78rem', color: '#94a3b8', margin: '2px 0 0', fontWeight: 600 }}>
                                Ambulance Command Centre
                            </p>
                        </div>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
                                <button
                                    key={id}
                                    onClick={() => setActiveTab(id)}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 6,
                                        padding: '8px 16px',
                                        borderRadius: 10,
                                        border: 'none',
                                        fontWeight: 700,
                                        fontSize: '0.78rem',
                                        cursor: 'pointer',
                                        transition: 'all .2s',
                                        background: activeTab === id ? '#0f172a' : '#f1f5f9',
                                        color: activeTab === id ? '#fff' : '#64748b',
                                        position: 'relative'
                                    }}
                                >
                                    <Icon size={14} />
                                    {label}
                                    {id === 'requests' && requests.length > 0 && (
                                        <span style={{
                                            background: '#dc2626', color: '#fff',
                                            fontSize: '0.6rem', fontWeight: 900,
                                            borderRadius: '50%', width: 16, height: 16,
                                            display: 'flex', alignItems: 'center', justifyContent: 'center'
                                        }}>{requests.length}</span>
                                    )}
                                </button>
                            ))}
                        </div>
                    </div>

                    {activeTab === 'overview' && renderOverview()}
                    {activeTab === 'requests' && renderRequests()}
                    {activeTab === 'elders' && renderElderUsers()}
                    {activeTab === 'prebookings' && renderPreBookings()}
                    {activeTab === 'acceptedbookings' && renderAcceptedBookings()}
                    {activeTab === 'active' && renderActiveTrip()}
                    {activeTab === 'history' && renderHistory()}
                    {activeTab === 'Profile' && renderProfile()}
                    {activeTab === 'Settings' && renderSettings()}

                    {/* Modals for full image view */}
                    {showProfilePicModal && (
                        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
                            <div style={{ position: 'relative', maxWidth: '90%', maxHeight: '90%' }}>
                                <button onClick={() => setShowProfilePicModal(false)} style={{ position: 'absolute', top: -40, right: 0, background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}>
                                    <X size={32} />
                                </button>
                                <img src={buildUrl(profilePhotoPath)} alt="Full Profile" style={{ maxWidth: '100%', maxHeight: '80vh', borderRadius: 8, boxShadow: '0 0 30px rgba(0,0,0,0.5)' }} />
                            </div>
                        </div>
                    )}
                    {showIdProofModal && (
                        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
                            <div style={{ position: 'relative', maxWidth: '90%', maxHeight: '90%' }}>
                                <button onClick={() => setShowIdProofModal(false)} style={{ position: 'absolute', top: -40, right: 0, background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}>
                                    <X size={32} />
                                </button>
                                <img src={buildUrl(idProofPath)} alt="Full ID Proof" style={{ maxWidth: '100%', maxHeight: '80vh', borderRadius: 8, boxShadow: '0 0 30px rgba(0,0,0,0.5)' }} />
                            </div>
                        </div>
                    )}
                </main>
            </div>
        );
    };

    const showDashboard = location.hash === '#dashboard';

    return (
        <div className={`volunteer-dashboard-container ${showDashboard ? 'dashboard-mode' : 'landing-mode'}`}>
            <Header />
            {showDashboard ? (
                renderDashboard()
            ) : (
                <>
                    <HeroSlider />
                    <AboutSection />
                    <AmbulanceServicesSection />
                    <ContentSection />
                    <ContactSection />
                </>
            )}
            {!showDashboard && <Footer />}
        </div>
    );
};

export default AmbulanceDashboard;
