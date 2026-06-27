import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
    LayoutDashboard, Users, UserCheck, History, MapPin, User,
    LogOut, Phone, FileText, AlertTriangle, Send, MessageSquare,
    Bell, X, ChevronRight, Eye, EyeOff, Clock, Check,
    CalendarPlus, Clipboard, Search, Filter, CheckCircle, Trash2,
    Camera, ShieldCheck, CheckCircle2, Save, Info, Link2Off, Siren, Activity, Award, TrendingUp, MessageCircle
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { validatePhone, validateName, sanitizePhone, sanitizeName, PHONE_ERROR_MESSAGE, NAME_ERROR_MESSAGE } from '../../utils/validation';
import api from '../../services/api';
import API_BASE_URL from '../../config/api';
import Header from '../../components/landing/Header';
import HeroSlider from '../../components/landing/HeroSlider';
import AboutSection from '../../components/landing/AboutSection';
import ContactSection from '../../components/landing/ContactSection';
import Footer from '../../components/landing/Footer';
import VolunteerServicesSection from '../../components/landing/VolunteerServicesSection';
import ContentSection from '../../components/landing/ContentSection';
import KERALA_DISTRICTS from '../../config/districts';
import '../../styles/VolunteerDashboard.css';

// ─── SOS POPUP ──────────────────────────────────────────────────────────────
const SosPopup = ({ alerts, onDismiss }) => {
    if (!alerts || alerts.length === 0) return null;
    return (
        <div className="vol-sos-overlay">
            <div className="vol-sos-popup">
                <div className="vol-sos-popup-header">
                    <span className="vol-sos-blink-dot" />
                    <h3>🚨 SOS ALERT!</h3>
                </div>
                <p className="vol-sos-popup-sub">
                    {alerts.length} emergency trigger{alerts.length > 1 ? 's' : ''} from your assigned elders
                </p>
                <div className="vol-sos-popup-list">
                    {alerts.map(a => (
                        <div key={a._id} className="vol-sos-popup-item">
                            <div className="vol-sos-item-name">{a.patient_name}</div>
                            <div className="vol-sos-item-loc">{a.place}, {a.district}</div>
                            {a.phone && (
                                <a href={`tel:${a.phone}`} className="vol-sos-call-btn">
                                    <Phone size={14} /> Call Now
                                </a>
                            )}
                        </div>
                    ))}
                </div>
                <button className="vol-sos-dismiss-btn" onClick={onDismiss}>
                    <X size={16} /> Dismiss All
                </button>
            </div>
        </div>
    );
};

// ─── ELDER CARD ──────────────────────────────────────────────────────────────
const ElderCard = ({ elder, onAccept, isAccepted, onMessage, hasSos, baseUrl }) => {
    const [expanded, setExpanded] = useState(false);
    const imgSrc = elder.profile_pic ? `${baseUrl}/${elder.profile_pic}` : null;

    return (
        <div className={`vol-elder-card ${hasSos ? 'vol-elder-sos' : ''}`}>
            {hasSos && (
                <div className="vol-sos-badge-card">
                    <span className="vol-sos-blink-dot small" /> SOS Active
                </div>
            )}
            <div className="vol-elder-card-top">
                <div className="vol-elder-avatar">
                    {imgSrc
                        ? <img src={imgSrc} alt={elder.name} />
                        : <User size={32} />
                    }
                </div>
                <div className="vol-elder-basic">
                    <div className="vol-elder-name">{elder.name}</div>
                    {elder.age && <div className="vol-elder-age">Age: {elder.age}</div>}
                    <div className="vol-elder-loc">
                        <MapPin size={12} /> {elder.place}, {elder.district}
                    </div>
                </div>
                {isAccepted && (
                    <span className="vol-accepted-tag">✓ Accepted</span>
                )}
            </div>

            <div className="vol-elder-actions">
                <a href={`tel:${elder.phone}`} className="vol-action-btn vol-btn-call">
                    <Phone size={14} /> {elder.phone}
                </a>
                {isAccepted && onMessage && (
                    <button className="vol-action-btn vol-btn-msg" onClick={() => onMessage(elder)}>
                        <MessageSquare size={14} /> Message
                    </button>
                )}
                {!isAccepted && onAccept && (
                    <button className="vol-action-btn vol-btn-accept" onClick={() => onAccept(elder._id)}>
                        <UserCheck size={14} /> Accept
                    </button>
                )}
                <button className="vol-action-btn vol-btn-info" onClick={() => setExpanded(!expanded)}>
                    <Eye size={14} /> {expanded ? 'Less' : 'Details'}
                </button>
            </div>

            {expanded && (
                <div className="vol-elder-details">
                    <div className="vol-detail-row">
                        <span className="vol-detail-label">Address</span>
                        <span>{elder.address || '-'}</span>
                    </div>
                    <div className="vol-detail-row">
                        <span className="vol-detail-label">Conditions</span>
                        <span>{elder.chronic_conditions || 'None'}</span>
                    </div>
                    <div className="vol-detail-row">
                        <span className="vol-detail-label">Emergency Contact</span>
                        <span>{elder.emergency_contact_name || '-'}</span>
                    </div>
                    <div className="vol-detail-row">
                        <span className="vol-detail-label">Emergency No.</span>
                        <span>
                            {elder.emergency_contact_number
                                ? <a href={`tel:${elder.emergency_contact_number}`} className="vol-tel-link">{elder.emergency_contact_number}</a>
                                : '-'
                            }
                        </span>
                    </div>
                    {elder.id_proof && (
                        <div className="vol-detail-row">
                            <span className="vol-detail-label">ID Document</span>
                            <a href={`${baseUrl}/${elder.id_proof}`} target="_blank" rel="noreferrer" className="vol-doc-link">
                                <FileText size={14} /> View Document
                            </a>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

// ─── CHAT PANEL ──────────────────────────────────────────────────────────────
const ChatPanel = ({ elder, volunteerId, onClose, baseUrl }) => {
    const [messages, setMessages] = useState([]);
    const [text, setText] = useState('');
    const [loading, setLoading] = useState(true);
    const bottomRef = useRef(null);

    const fetchMessages = useCallback(async () => {
        try {
            const res = await api.get(`/volunteer/messages/${elder.elder_id || elder._id}`);
            if (res.success) setMessages(res.data);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    }, [elder]);

    useEffect(() => {
        fetchMessages();
        const interval = setInterval(fetchMessages, 5000);
        return () => clearInterval(interval);
    }, [fetchMessages]);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const sendMessage = async () => {
        if (!text.trim()) return;
        try {
            const res = await api.post(`/volunteer/messages/${elder.elder_id || elder._id}`, { message: text });
            if (res.success) {
                setMessages(prev => [...prev, res.data]);
                setText('');
            }
        } catch (e) {
            console.error(e);
        }
    };

    const imgSrc = elder.profile_pic ? `${baseUrl}/${elder.profile_pic}` : null;

    return (
        <div className="vol-chat-overlay">
            <div className="vol-chat-panel">
                <div className="vol-chat-header">
                    <div className="vol-chat-avatar">
                        {imgSrc ? <img src={imgSrc} alt={elder.name} /> : <User size={20} />}
                    </div>
                    <div>
                        <div className="vol-chat-name">{elder.name}</div>
                        <div className="vol-chat-sub">{elder.place}</div>
                    </div>
                    <button className="vol-chat-close" onClick={onClose}><X size={20} /></button>
                </div>

                <div className="vol-chat-messages">
                    {loading ? (
                        <div className="vol-chat-loading">Loading messages...</div>
                    ) : messages.length === 0 ? (
                        <div className="vol-chat-empty">No messages yet. Start a conversation!</div>
                    ) : (
                        messages.map(m => {
                            const isMe = m.sender_role === 'Volunteer';
                            return (
                                <div key={m._id} className={`vol-msg-row ${isMe ? 'vol-msg-me' : 'vol-msg-them'}`}>
                                    <div className="vol-msg-bubble">{m.message}</div>
                                    <div className="vol-msg-time">
                                        {m.sent_at ? new Date(m.sent_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                                    </div>
                                </div>
                            );
                        })
                    )}
                    <div ref={bottomRef} />
                </div>

                <div className="vol-chat-input-row">
                    <input
                        className="vol-chat-input"
                        placeholder="Type a message..."
                        value={text}
                        onChange={e => setText(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && sendMessage()}
                    />
                    <button className="vol-chat-send" onClick={sendMessage}>
                        <Send size={18} />
                    </button>
                </div>
            </div>
        </div>
    );
};

// ─── MAIN DASHBOARD ──────────────────────────────────────────────────────────
const VolunteerDashboard = () => {
    const { user, logout, updateUser } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const [activeSection, setActiveSection] = useState('Home');
    const [loading, setLoading] = useState(true);
    const [realTimeErrors, setRealTimeErrors] = useState({});
    const [profileData, setProfileData] = useState(null);
    const [stats, setStats] = useState(null);

    // Elder data
    const [nearbyElders, setNearbyElders] = useState([]);
    const [acceptedElders, setAcceptedElders] = useState([]);
    const [elderHistory, setElderHistory] = useState([]);

    // SOS
    const [sosAlerts, setSosAlerts] = useState([]);
    const [showSosPopup, setShowSosPopup] = useState(false);
    const [seenSosIds, setSeenSosIds] = useState(new Set());

    // Chat
    const [chatElder, setChatElder] = useState(null);

    // Visited Patients
    const [visitedPatients, setVisitedPatients] = useState([]);
    const [visitForm, setVisitForm] = useState({
        area_name: '', visit_date: new Date().toISOString().split('T')[0],
        purpose: '', notes: '', elder_id: '', elder_name: ''
    });
    const [visitFilter, setVisitFilter] = useState({ date: '', month: '' });

    // Profile
    const [profileUpdates, setProfileUpdates] = useState({ name: '', phone: '', address: '', district: '', place: '', new_password: '', confirm_password: '' });
    const [showPassword, setShowPassword] = useState(false);
    const [profilePic, setProfilePic] = useState(null);
    const [picPreview, setPicPreview] = useState(null);
    const [idProof, setIdProof] = useState(null);
    const [idPreview, setIdPreview] = useState(null);
    const [showPicModal, setShowPicModal] = useState(false);
    const [showIdModal, setShowIdModal] = useState(false);

    // Save loading states
    const [savingDetails, setSavingDetails] = useState(false);
    const [savingPassword, setSavingPassword] = useState(false);
    const [savingPhoto, setSavingPhoto] = useState(false);
    const [savingId, setSavingId] = useState(false);

    // History tab
    const [historyView, setHistoryView] = useState('elders'); // 'elders' | 'visited'

    // Search
    const [nearbySearch, setNearbySearch] = useState('');

    const baseUrl = API_BASE_URL.replace('/api', '');

    const fetchAll = useCallback(async () => {
        try {
            const [profileRes, statsRes, nearRes, acceptedRes, histRes, visitRes, sosRes] = await Promise.all([
                api.get('/volunteer/profile'),
                api.get('/volunteer/stats'),
                api.get('/volunteer/nearby-elders'),
                api.get('/volunteer/accepted-elders'),
                api.get('/volunteer/elder-history'),
                api.get('/volunteer/visited-patients'),
                api.get('/volunteer/sos-alerts'),
            ]);

            if (profileRes.success) {
                setProfileData(profileRes.data);
                setProfileUpdates(prev => ({
                    ...prev,
                    name: profileRes.data.name || '',
                    phone: profileRes.data.phone || '',
                    address: profileRes.data.address || '',
                    district: profileRes.data.district || '',
                    place: profileRes.data.place || '',
                }));
                if (profileRes.data.profile_pic) {
                    setPicPreview(`${baseUrl}/${profileRes.data.profile_pic}`);
                }
                if (profileRes.data.id_proof) {
                    setIdPreview(`${baseUrl}/${profileRes.data.id_proof}`);
                }
            }
            if (statsRes.success) setStats(statsRes.data);
            if (nearRes.success) setNearbyElders(nearRes.data);
            if (acceptedRes.success) setAcceptedElders(acceptedRes.data);
            if (histRes.success) setElderHistory(histRes.data);
            if (visitRes.success) setVisitedPatients(visitRes.data);
            if (sosRes.success) {
                const newAlerts = sosRes.data.filter(a => !seenSosIds.has(a._id));
                setSosAlerts(sosRes.data);
                if (newAlerts.length > 0) {
                    setShowSosPopup(true);
                }
            }

        } catch (err) {
            console.error("Fetch Error:", err);
        } finally {
            setLoading(false);
        }
    }, [baseUrl]);

    useEffect(() => {
        fetchAll();
        const interval = setInterval(async () => {
            try {
                const [sosRes, acceptedRes] = await Promise.all([
                    api.get('/volunteer/sos-alerts'),
                    api.get('/volunteer/accepted-elders'),
                ]);
                if (sosRes.success) {
                    const newAlerts = sosRes.data.filter(a => !seenSosIds.has(a._id));
                    setSosAlerts(sosRes.data);
                    if (newAlerts.length > 0) setShowSosPopup(true);
                }
                if (acceptedRes.success) setAcceptedElders(acceptedRes.data);
            } catch (e) { }
        }, 10000);
        return () => clearInterval(interval);
    }, [fetchAll]);

    const dismissSos = () => {
        setSeenSosIds(prev => new Set([...prev, ...sosAlerts.map(a => a._id)]));
        setShowSosPopup(false);
    };

    const handleLogout = () => { logout(); navigate('/'); };

    const handleAcceptElder = async (elderId) => {
        try {
            const res = await api.post(`/volunteer/elders/${elderId}/accept`);
            if (res.success) {
                alert('Elder accepted! They are now in your Active Users list.');
                fetchAll();
                setActiveSection('Active Users');
            } else {
                alert(res.message || 'Could not accept.');
            }
        } catch (err) {
            alert(err?.response?.data?.message || err?.message || 'Operation failed.');
        }
    };

    const handleUnassignElder = async (elderId) => {
        if (!window.confirm("Are you sure you want to unassign this elder? You can re-assign them later from 'Nearby Elders'.")) return;
        try {
            const res = await api.delete(`/volunteer/elders/${elderId}/unassign`);
            if (res.success) {
                alert('Elder unassigned.');
                fetchAll();
            }
        } catch (err) { alert('Operation failed.'); }
    };

    const handleCompleteSos = async (sosId) => {
        if (!window.confirm("Mark this SOS alert as completed?")) return;
        try {
            const res = await api.post(`/volunteer/sos/${sosId}/complete`);
            if (res.success) {
                alert('SOS alert marked as resolved.');
                fetchAll();
            }
        } catch (err) { alert('Failed to complete SOS.'); }
    };

    const handleSaveVisit = async (e) => {
        e.preventDefault();
        try {
            const res = await api.post('/volunteer/visited-patients', visitForm);
            if (res.success) {
                alert('Visit logged successfully!');
                setVisitForm({
                    area_name: '', visit_date: new Date().toISOString().split('T')[0],
                    purpose: '', notes: '', elder_id: '', elder_name: ''
                });
                fetchAll();
            }
        } catch (err) {
            alert('Failed to log visit.');
        }
    };

    const handleUpdateDetails = async (e) => {
        if(e) e.preventDefault();
        setSavingDetails(true);
        try {
            const formData = new FormData();
            formData.append('name', profileUpdates.name);
            formData.append('phone', profileUpdates.phone);
            formData.append('address', profileUpdates.address);
            formData.append('district', profileUpdates.district);
            formData.append('place', profileUpdates.place);
            const res = await api.put('/volunteer/profile', formData);
            if (res.success) { alert('Personal details updated!'); fetchAll(); }
        } catch (err) { alert('Update failed.'); }
        finally { setSavingDetails(false); }
    };

    const handleUpdatePassword = async (e) => {
        if(e) e.preventDefault();
        if(!profileUpdates.new_password) return alert('Enter a new password');
        if(profileUpdates.new_password !== profileUpdates.confirm_password) return alert('Passwords do not match!');
        setSavingPassword(true);
        try {
            const formData = new FormData();
            formData.append('new_password', profileUpdates.new_password);
            const res = await api.put('/volunteer/profile', formData);
            if (res.success) {
                alert('Password updated!');
                setProfileUpdates(prev => ({ ...prev, new_password: '', confirm_password: '' }));
                fetchAll();
            }
        } catch (err) { alert('Password update failed.'); }
        finally { setSavingPassword(false); }
    };

    const handleUpdatePhoto = async () => {
        if (!profilePic) return;
        setSavingPhoto(true);
        try {
            const formData = new FormData();
            formData.append('profile_pic', profilePic);
            const res = await api.put('/volunteer/profile', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
            if (res.success) { alert('Profile photo updated!'); setProfilePic(null); fetchAll(); }
        } catch (err) { alert('Photo update failed.'); }
        finally { setSavingPhoto(false); }
    };

    const handleUpdateID = async () => {
        if (!idProof) return;
        setSavingId(true);
        try {
            const formData = new FormData();
            formData.append('id_proof', idProof);
            const res = await api.put('/volunteer/profile', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
            if (res.success) { alert('ID document updated!'); setIdProof(null); fetchAll(); }
        } catch (err) { alert('ID update failed.'); }
        finally { setSavingId(false); }
    };

    const handlePhotoChange = (e) => {
        const file = e.target.files[0];
        if (file) { setProfilePic(file); setPicPreview(URL.createObjectURL(file)); }
    };

    const handleIdProofChange = (e) => {
        const file = e.target.files[0];
        if (file) { setIdProof(file); setIdPreview(URL.createObjectURL(file)); }
    };

    const isBlocked = profileData?.status === 'blocked';
    const activeSosCount = sosAlerts.length;

    // ── SIDEBAR ──────────────────────────────────────────────────────────────
    const navItems = [
        { id: 'Home', icon: LayoutDashboard, label: 'Home' },
        { id: 'Nearby Elder', icon: MapPin, label: 'Nearby Elder' },
        { id: 'Active Users', icon: UserCheck, label: 'Active Users', badge: acceptedElders.filter(e => e.has_active_sos).length },
        { id: 'History', icon: History, label: 'History' },
        { id: 'Visited Patient', icon: Clipboard, label: 'Visited Patient' },
        { id: 'Profile', icon: User, label: 'Profile' },
    ];

    const renderSidebar = () => (
        <div className="volunteer-sidebar">
            <div className="vol-sidebar-user">
                <div className="vol-sidebar-avatar">
                    {picPreview
                        ? <img src={picPreview} alt="You" />
                        : <User size={28} />
                    }
                </div>
                <div>
                    <div className="vol-sidebar-name">{profileData?.name || 'Volunteer'}</div>
                    <div className="vol-sidebar-district">{profileData?.district}</div>
                </div>
            </div>
            <h3 className="sidebar-title">Main Menu</h3>
            <nav className="sidebar-nav">
                {navItems.map(item => (
                    <button
                        key={item.id}
                        className={`sidebar-item ${activeSection === item.id ? 'active' : ''}`}
                        onClick={() => setActiveSection(item.id)}
                    >
                        <item.icon size={18} />
                        <span>{item.label}</span>
                        {item.badge > 0 && (
                            <span className="vol-sos-sidebar-badge">{item.badge}</span>
                        )}
                    </button>
                ))}

                {/* SOS alert bell */}
                {activeSosCount > 0 && (
                    <button className="sidebar-item vol-sos-bell-btn" onClick={() => setShowSosPopup(true)}>
                        <Bell size={18} />
                        <span>SOS Alerts</span>
                        <span className="vol-sos-sidebar-badge blink">{activeSosCount}</span>
                    </button>
                )}

                <button className="sidebar-item logout-item" onClick={handleLogout}>
                    <LogOut size={18} />
                    <span>Logout</span>
                </button>
            </nav>
        </div>
    );

    // ── HOME ─────────────────────────────────────────────────────────────────
    const renderHome = () => (
        <div className="animate-fade-in">
            <h2 className="section-title">Dashboard Overview</h2>

            {isBlocked && (
                <div className="blocked-message mb-8">
                    <AlertTriangle size={24} />
                    <div>
                        <b>Account Restricted</b>
                        <p className="m-0 opacity-80">Your account is restricted. Please contact support.</p>
                    </div>
                </div>
            )}

            <div className="stats-grid mb-8">
                {[
                    { label: 'Nearby Elders', value: nearbyElders.length, icon: MapPin, color: 'stat-icon-blue' },
                    { label: 'Active Users', value: acceptedElders.length, icon: UserCheck, color: 'stat-icon-green' },
                    { label: 'Visited Patients', value: visitedPatients.length, icon: Clipboard, color: 'stat-icon-yellow' },
                    { label: 'SOS Alerts', value: activeSosCount, icon: AlertTriangle, color: 'stat-icon-red' },
                ].map(s => (
                    <div key={s.label} className="stat-card">
                        <div className={`stat-icon-wrapper ${s.color}`}><s.icon size={22} /></div>
                        <div className="stat-info">
                            <div className="stat-value">{s.value}</div>
                            <div className="stat-label">{s.label}</div>
                        </div>
                    </div>
                ))}
            </div>

            <div className="vol-home-grid">
                <div className="card">
                    <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                        <User size={18} style={{ color: 'var(--primary)' }} /> Volunteer Identity
                    </h3>
                    <div className="vol-identity-rows">
                        {[
                            ['Name', profileData?.name],
                            ['District', profileData?.district],
                            ['Status', profileData?.verification_status],
                            ['Phone', profileData?.phone],
                        ].map(([k, v]) => (
                            <div key={k} className="vol-identity-row">
                                <span className="vol-identity-label">{k}</span>
                                <span className="vol-identity-val">{v || '-'}</span>
                            </div>
                        ))}
                        {profileData?.id_proof && (
                            <a href={`${baseUrl}/${profileData.id_proof}`} target="_blank" rel="noreferrer" className="id-document-preview mt-2">
                                <FileText size={14} style={{ display: 'inline', marginRight: 6 }} /> View ID Document
                            </a>
                        )}
                    </div>
                </div>

                <div className="card" style={{ background: 'linear-gradient(135deg,#1d4ed8,#2563eb)', color: '#fff' }}>
                    <h3 style={{ color: '#fff', marginBottom: 8 }}>Ready to Help?</h3>
                    <p style={{ opacity: 0.9, marginBottom: 20 }}>
                        There are <strong>{nearbyElders.length}</strong> elders in your district (<strong>{profileData?.district}</strong>).
                        Accept elders and start monitoring their wellbeing.
                    </p>
                    <button
                        className="vol-hero-btn"
                        onClick={() => setActiveSection('Nearby Elder')}
                        disabled={isBlocked}
                    >
                        View Nearby Elders <ChevronRight size={16} />
                    </button>
                </div>
            </div>
        </div>
    );

    // ── NEARBY ELDERS ─────────────────────────────────────────────────────────
    const renderNearbyElders = () => {
        const acceptedIds = new Set(acceptedElders.map(e => e.elder_id));
        const sosElderIds = new Set(sosAlerts.map(a => a._id));
        const filtered = nearbyElders.filter(e =>
            nearbySearch === '' ||
            e.name?.toLowerCase().includes(nearbySearch.toLowerCase()) ||
            e.place?.toLowerCase().includes(nearbySearch.toLowerCase())
        );

        return (
            <div className="animate-fade-in">
                <div className="vol-section-header">
                    <h2 className="section-title">Nearby Elders</h2>
                    <div className="vol-search-bar">
                        <Search size={16} />
                        <input
                            placeholder="Search by name or place..."
                            value={nearbySearch}
                            onChange={e => setNearbySearch(e.target.value)}
                        />
                    </div>
                </div>

                {filtered.length === 0 ? (
                    <div className="card text-center py-12">
                        <Users size={48} className="mx-auto opacity-20 mb-4" />
                        <h3>No Elders Found</h3>
                        <p style={{ color: 'var(--text-muted)' }}>No registered elders in {profileData?.district} district yet.</p>
                    </div>
                ) : (
                    <div className="vol-elder-grid">
                        {filtered.map(elder => (
                            <ElderCard
                                key={elder._id}
                                elder={elder}
                                isAccepted={acceptedIds.has(elder._id)}
                                onAccept={!acceptedIds.has(elder._id) ? handleAcceptElder : null}
                                onMessage={acceptedIds.has(elder._id) ? (e) => setChatElder(acceptedElders.find(ae => ae.elder_id === e._id) || e) : null}
                                hasSos={sosElderIds.has(elder._id)}
                                baseUrl={baseUrl}
                            />
                        ))}
                    </div>
                )}
            </div>
        );
    };

    // ── ACTIVE USERS ──────────────────────────────────────────────────────────
    const renderActiveUsers = () => (
        <div className="animate-fade-in">
            <div className="vol-section-header" style={{ marginBottom: 20 }}>
                <h2 className="section-title" style={{ marginBottom: 0 }}>Active Users</h2>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569', background: '#f1f5f9', padding: '4px 14px', borderRadius: 20, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ color: acceptedElders.length >= 5 ? '#dc2626' : '#16a34a', fontWeight: 900 }}>{acceptedElders.length}</span>
                    <span style={{ color: '#94a3b8' }}>/5 slots</span>
                    {[...Array(5)].map((_, i) => (
                        <span key={i} style={{ width: 8, height: 8, borderRadius: '50%', background: i < acceptedElders.length ? '#16a34a' : '#e2e8f0', display: 'inline-block' }} />
                    ))}
                </span>
            </div>
            {acceptedElders.length === 0 ? (
                <div className="card text-center py-12">
                    <UserCheck size={48} className="mx-auto opacity-20 mb-4" />
                    <h3>No Accepted Elders Yet</h3>
                    <p style={{ color: 'var(--text-muted)' }}>Go to Nearby Elder to accept and monitor elders.</p>
                    <button className="primary-btn mt-6" onClick={() => setActiveSection('Nearby Elder')}>Browse Elders</button>
                </div>
            ) : (
                <div className="vol-elder-grid">
                    {acceptedElders.map(elder => (
                        <div key={elder._id} className={`vol-elder-card vol-active-card ${elder.has_active_sos ? 'vol-elder-sos' : ''}`}>
                            {elder.has_active_sos && (
                                <div className="vol-sos-badge-card">
                                    <span className="vol-sos-blink-dot small" /> SOS Active
                                </div>
                            )}
                            <div className="vol-elder-card-top">
                                <div className="vol-elder-avatar">
                                    {elder.profile_pic
                                        ? <img src={`${baseUrl}/${elder.profile_pic}`} alt={elder.name} />
                                        : <User size={32} />
                                    }
                                </div>
                                <div className="vol-elder-basic">
                                    <div className="vol-elder-name">{elder.name}</div>
                                    {elder.age && <div className="vol-elder-age">Age: {elder.age}</div>}
                                    <div className="vol-elder-loc"><MapPin size={12} /> {elder.place}, {elder.district}</div>
                                </div>
                                {elder.has_active_sos && (
                                    <span className="vol-sos-pulse-btn" />
                                )}
                            </div>

                            <div className="vol-active-details">
                                <div className="vol-detail-row">
                                    <span className="vol-detail-label">Accepted</span>
                                    <span>{elder.accepted_at ? new Date(elder.accepted_at).toLocaleDateString() : '-'}</span>
                                </div>
                                <div className="vol-detail-row">
                                    <span className="vol-detail-label">Conditions</span>
                                    <span>{elder.chronic_conditions || 'None'}</span>
                                </div>
                                
                                {elder.emergency_contact_name && (
                                    <div className="vol-detail-row vol-emergency-contact">
                                        <span className="vol-detail-label">Emergency Contact</span>
                                        <div className="vol-contact-info">
                                            <span className="vol-contact-name">{elder.emergency_contact_name}</span>
                                            <a href={`tel:${elder.emergency_contact_number}`} className="vol-contact-phone">
                                                <Phone size={12} /> {elder.emergency_contact_number}
                                            </a>
                                        </div>
                                    </div>
                                )}

                                {elder.ambulance_info && (
                                    <div className="vol-assigned-ambulance">
                                        <div className="vol-ambu-header">
                                            <Siren size={14} className="vol-ambu-icon" />
                                            <span>Assigned Ambulance</span>
                                        </div>
                                        <div className="vol-ambu-content">
                                            <div className="vol-ambu-avatar">
                                                {elder.ambulance_info.profile_pic ? (
                                                    <img src={`${baseUrl}/${elder.ambulance_info.profile_pic}`} alt="Driver" />
                                                ) : (
                                                    <User size={20} />
                                                )}
                                            </div>
                                            <div className="vol-ambu-driver">
                                                <div className="vol-driver-name">{elder.ambulance_info.driver_name}</div>
                                                <div className="vol-driver-sub">{elder.ambulance_info.ambulance_number} • {elder.ambulance_info.service_type}</div>
                                                <a href={`tel:${elder.ambulance_info.phone}`} className="vol-driver-call">
                                                    <Phone size={12} /> {elder.ambulance_info.phone}
                                                </a>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {elder.id_proof && (
                                    <div className="vol-detail-row">
                                        <span className="vol-detail-label">ID Proof</span>
                                        <a href={`${baseUrl}/${elder.id_proof}`} target="_blank" rel="noreferrer" className="vol-doc-link">
                                            <FileText size={13} /> View Document
                                        </a>
                                    </div>
                                )}
                            </div>

                            <div className="vol-elder-actions">
                                <a href={`tel:${elder.phone}`} className="vol-action-btn vol-btn-call">
                                    <Phone size={14} /> {elder.phone}
                                </a>
                                <button className="vol-action-btn vol-btn-msg" onClick={() => setChatElder(elder)}>
                                    <MessageSquare size={14} /> Message
                                </button>
                                {elder.has_active_sos && (
                                    <button className="vol-action-btn vol-btn-sos-complete"
                                        onClick={() => handleCompleteSos(elder.sos_id)}
                                        style={{ background: '#ecfdf5', color: '#10b981', borderColor: '#a7f3d0' }}>
                                        <CheckCircle size={14} /> Complete SOS
                                    </button>
                                )}
                                <button className="vol-action-btn vol-btn-delete"
                                    onClick={() => handleUnassignElder(elder.elder_id)}
                                    style={{ background: '#fff1f2', color: '#e11d48', borderColor: '#fecdd3' }}>
                                    <Trash2 size={14} /> Unselect
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );

    // ── HISTORY ───────────────────────────────────────────────────────────────
    const renderHistory = () => (
        <div className="animate-fade-in">
            <div className="vol-section-header">
                <h2 className="section-title">History</h2>
                <div className="vol-tab-switcher">
                    <button
                        className={`vol-tab-btn ${historyView === 'elders' ? 'active' : ''}`}
                        onClick={() => setHistoryView('elders')}
                    >Accepted Elders</button>
                    <button
                        className={`vol-tab-btn ${historyView === 'visited' ? 'active' : ''}`}
                        onClick={() => setHistoryView('visited')}
                    >Visited Patients</button>
                </div>
            </div>

            {historyView === 'elders' ? (
                <div className="card overflow-hidden p-0">
                    <table className="history-table">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>Name</th>
                                <th>Place</th>
                                <th>District</th>
                                <th>Accepted On</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {elderHistory.map((h, i) => (
                                <tr key={h._id}>
                                    <td style={{ color: 'var(--text-muted)' }}>{i + 1}</td>
                                    <td className="font-bold">{h.name}</td>
                                    <td>{h.place}</td>
                                    <td>{h.district}</td>
                                    <td>{h.accepted_at ? new Date(h.accepted_at).toLocaleDateString() : '-'}</td>
                                    <td>
                                        <span className={`vol-status-badge ${h.status === 'active' ? 'vol-badge-active' : 'vol-badge-past'}`}>
                                            {h.status}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {elderHistory.length === 0 && (
                        <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                            No elder history recorded yet.
                        </div>
                    )}
                </div>
            ) : (
                <div className="card overflow-hidden p-0">
                    <table className="history-table">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>Area / Village</th>
                                <th>Elder</th>
                                <th>Date</th>
                                <th>Purpose</th>
                                <th>Notes</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visitedPatients.map((v, i) => (
                                <tr key={v._id}>
                                    <td style={{ color: 'var(--text-muted)' }}>{i + 1}</td>
                                    <td className="font-bold">{v.area_name}</td>
                                    <td>{v.elder_name || '-'}</td>
                                    <td>{v.visit_date}</td>
                                    <td>{v.purpose}</td>
                                    <td style={{ maxWidth: 220, fontSize: '0.85rem' }}>{v.notes || '-'}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {visitedPatients.length === 0 && (
                        <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                            No visits recorded yet.
                        </div>
                    )}
                </div>
            )}
        </div>
    );

    // ── VISITED PATIENTS ──────────────────────────────────────────────────────
    const renderVisitedPatients = () => {
        return (
            <div className="animate-fade-in">
                <h2 className="section-title">Visited Patient</h2>
                <div className="vol-visited-layout">
                    {/* Add Visit Form */}
                    <div className="card vol-visit-form-card">
                        <h3 style={{ marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
                            <CalendarPlus size={18} style={{ color: 'var(--primary)' }} /> Add Visited Area
                        </h3>
                        <form onSubmit={handleSaveVisit}>
                            <div className="vol-form-group">
                                <label>Area / Village Name *</label>
                                <input
                                    required
                                    value={visitForm.area_name}
                                    onChange={e => setVisitForm({ ...visitForm, area_name: e.target.value })}
                                    placeholder="e.g. Mavelikara"
                                />
                            </div>
                            <div className="vol-form-group">
                                <label>Select Elder (Optional)</label>
                                <select
                                    value={visitForm.elder_id}
                                    onChange={e => {
                                        const sel = acceptedElders.find(ae => ae.elder_id === e.target.value);
                                        setVisitForm({
                                            ...visitForm,
                                            elder_id: e.target.value,
                                            elder_name: sel?.name || ''
                                        });
                                    }}
                                >
                                    <option value="">- No specific elder -</option>
                                    {acceptedElders.map(ae => (
                                        <option key={ae.elder_id} value={ae.elder_id}>{ae.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="vol-form-group">
                                <label>Visit Date *</label>
                                <input
                                    type="date"
                                    required
                                    value={visitForm.visit_date}
                                    onChange={e => setVisitForm({ ...visitForm, visit_date: e.target.value })}
                                />
                            </div>
                            <div className="vol-form-group">
                                <label>Purpose of Visit *</label>
                                <input
                                    required
                                    value={visitForm.purpose}
                                    onChange={e => setVisitForm({ ...visitForm, purpose: e.target.value })}
                                    placeholder="e.g. Vaccination, Checkup..."
                                />
                            </div>
                            <div className="vol-form-group">
                                <label>Notes</label>
                                <textarea
                                    rows={3}
                                    value={visitForm.notes}
                                    onChange={e => setVisitForm({ ...visitForm, notes: e.target.value })}
                                    placeholder="Additional observations..."
                                />
                            </div>
                            <button type="submit" className="primary-btn btn-block" style={{ marginTop: 8 }}>
                                <Check size={16} /> Save Details
                            </button>
                        </form>
                    </div>

                    {/* Visited Areas Table */}
                    <div className="vol-visit-table-card card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                            <h3>Visited Areas</h3>
                            <div style={{ display: 'flex', gap: 8 }}>
                                <input
                                    type="date"
                                    className="vol-filter-input"
                                    value={visitFilter.date}
                                    onChange={e => setVisitFilter({ ...visitFilter, date: e.target.value })}
                                    title="Filter by Date"
                                />
                                <input
                                    type="month"
                                    className="vol-filter-input"
                                    value={visitFilter.month}
                                    onChange={e => setVisitFilter({ ...visitFilter, month: e.target.value })}
                                    title="Filter by Month"
                                />
                                <button className="vol-clear-btn" onClick={() => setVisitFilter({ date: '', month: '' })}>Clear</button>
                            </div>
                        </div>
                        <div className="vol-visit-table-wrap">
                            <table className="history-table">
                                <thead>
                                    <tr>
                                        <th>#</th>
                                        <th>Area Name</th>
                                        <th>Elder</th>
                                        <th>Date</th>
                                        <th>Purpose</th>
                                        <th>Notes</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {visitedPatients
                                        .filter(v => {
                                            if (visitFilter.date) {
                                                const d = new Date(visitFilter.date).toLocaleDateString('en-GB');
                                                if (v.visit_date !== d) return false;
                                            }
                                            if (visitFilter.month) {
                                                const [y, m] = visitFilter.month.split('-');
                                                const [dd, mm, yyyy] = (v.visit_date || '').split('-');
                                                if (mm !== m || yyyy !== y) return false;
                                            }
                                            return true;
                                        })
                                        .map((v, i) => (
                                            <tr key={v._id}>
                                                <td style={{ color: 'var(--text-muted)' }}>{i + 1}</td>
                                                <td className="font-bold">{v.area_name}</td>
                                                <td>{v.elder_name || '-'}</td>
                                                <td>{v.visit_date}</td>
                                                <td>{v.purpose}</td>
                                                <td style={{ maxWidth: 220, fontSize: '0.85rem' }}>{v.notes || '-'}</td>
                                            </tr>
                                        ))}
                                </tbody>
                            </table>
                            {visitedPatients.length === 0 && (
                                <div style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
                                    No visits recorded yet.
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    // ── PROFILE ───────────────────────────────────────────────────────────────
    const renderProfile = () => (
        <div className="animate-fade-in py-6">
            <div className="max-w-4xl mx-auto">
                <h2 className="section-title">Volunteer Settings</h2>
                <p style={{ color: '#64748b', marginBottom: 28, fontSize: '0.875rem' }}>Manage your profile, documents, and account security.</p>

                {/* ── Personal Details ── */}
                <div className="card shadow-sm p-6 mb-6">
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: 16, borderBottom: '1px solid #f1f5f9', paddingBottom: 12 }}>Personal Details</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {[
                            { label: 'Full Name', key: 'name', type: 'text' },
                            { label: 'Phone', key: 'phone', type: 'text' },
                            { label: 'Place', key: 'place', type: 'text' },
                        ].map(f => (
                            <div key={f.key} className="vol-form-group">
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">{f.label}</label>
                                <input
                                    type={f.type}
                                    className={`form-control ${realTimeErrors[f.key] ? 'border-red-500' : ''}`}
                                    value={profileUpdates[f.key]}
                                    onChange={e => {
                                        let val = e.target.value;
                                        const newErrors = { ...realTimeErrors };

                                        if (f.key === 'name') {
                                            val = sanitizeName(val);
                                            if (val.length > 0 && !validateName(val)) newErrors.name = NAME_ERROR_MESSAGE;
                                            else delete newErrors.name;
                                        }
                                        if (f.key === 'phone') {
                                            val = sanitizePhone(val);
                                            if (val.length > 0 && val.length !== 10) newErrors.phone = "Phone number must be exactly 10 digits";
                                            else delete newErrors.phone;
                                        }

                                        setRealTimeErrors(newErrors);
                                        setProfileUpdates({ ...profileUpdates, [f.key]: val });
                                    }}
                                />
                                {realTimeErrors[f.key] && <p style={{ color: 'red', fontSize: '0.7rem', marginTop: 4 }}>{realTimeErrors[f.key]}</p>}
                            </div>
                        ))}
                        <div className="vol-form-group">
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-2">District</label>
                            <select 
                                className="form-control"
                                value={profileUpdates.district}
                                onChange={e => setProfileUpdates({ ...profileUpdates, district: e.target.value })}
                                style={{ background: '#f8fafc' }}
                            >
                                <option value="">Select District</option>
                                {KERALA_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
                            </select>
                        </div>
                    </div>
                    <div className="vol-form-group mt-6">
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Address</label>
                        <textarea
                            className="form-control"
                            rows={3}
                            value={profileUpdates.address}
                            onChange={e => setProfileUpdates({ ...profileUpdates, address: e.target.value })}
                        />
                    </div>
                    <div className="flex justify-end mt-6 pt-4 border-t border-slate-50">
                        <button 
                            className="primary-btn" 
                            onClick={handleUpdateDetails}
                            disabled={savingDetails}
                        >
                            <CheckCircle2 size={16} /> {savingDetails ? 'Saving...' : 'Save Details'}
                        </button>
                    </div>
                </div>

                {/* ── Profile Photo ── */ }
                <div className="card shadow-sm p-6 mb-6">
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: 16, borderBottom: '1px solid #f1f5f9', paddingBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Camera size={18} color="var(--primary)" /> Profile Photo
                    </h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 20, background: '#f8fafc', borderRadius: 12, padding: '16px 20px', marginBottom: 20, border: '1px solid #e2e8f0' }}>
                        <div style={{ width: 64, height: 64, borderRadius: '50%', overflow: 'hidden', background: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            {picPreview ? (
                                <img src={picPreview} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : (
                                <User size={32} color="#fff" />
                            )}
                        </div>
                        <div style={{ flex: 1 }}>
                            <div style={{ fontWeight: 700, color: '#1e293b' }}>{profileUpdates.name}</div>
                            <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{profilePic ? 'New photo selected' : 'Current profile photo'}</div>
                        </div>
                        {picPreview && (
                            <button onClick={() => setShowPicModal(true)} className="vol-view-btn">
                                <Eye size={14} /> View
                            </button>
                        )}
                    </div>
                    <div className="flex-between">
                        <div className="flex gap-4">
                            <input type="file" id="vol-pic-input" accept="image/*" onChange={handlePhotoChange} hidden />
                            <button onClick={() => document.getElementById('vol-pic-input').click()} className="secondary-btn">
                                <Camera size={14} /> Change Photo
                            </button>
                        </div>
                        <button 
                            className="primary-btn" 
                            disabled={!profilePic || savingPhoto}
                            onClick={handleUpdatePhoto}
                        >
                            <CheckCircle2 size={16} /> {savingPhoto ? 'Saving...' : 'Save Photo'}
                        </button>
                    </div>
                </div>

                {/* ── ID Document ── */}
                <div className="card shadow-sm p-6 mb-6">
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: 16, borderBottom: '1px solid #f1f5f9', paddingBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                        <ShieldCheck size={18} color="var(--primary)" /> ID Document
                    </h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 20, background: '#f8fafc', borderRadius: 12, padding: '16px 20px', marginBottom: 20, border: '1px solid #e2e8f0' }}>
                        <div style={{ width: 64, height: 48, borderRadius: 6, overflow: 'hidden', background: '#e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            {idPreview ? (
                                <img src={idPreview} alt="ID" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : (
                                <FileText size={24} color="#94a3b8" />
                            )}
                        </div>
                        <div style={{ flex: 1 }}>
                            <div style={{ fontWeight: 700, color: '#1e293b' }}>Verification Document</div>
                            <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{idProof ? 'New document selected' : 'Current identity proof'}</div>
                        </div>
                        {idPreview && (
                            <button onClick={() => setShowIdModal(true)} className="vol-view-btn">
                                <Eye size={14} /> View
                            </button>
                        )}
                    </div>
                    <div className="flex-between">
                        <div className="flex gap-4">
                            <input type="file" id="vol-id-input" accept="image/*" onChange={handleIdProofChange} hidden />
                            <button onClick={() => document.getElementById('vol-id-input').click()} className="secondary-btn">
                                <FileText size={14} /> Change Document
                            </button>
                        </div>
                        <button 
                            className="primary-btn" 
                            disabled={!idProof || savingId}
                            onClick={handleUpdateID}
                        >
                            <CheckCircle2 size={16} /> {savingId ? 'Saving...' : 'Save Document'}
                        </button>
                    </div>
                </div>

                {/* ── Change Password ── */}
                <div className="card shadow-sm p-6">
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: 16, borderBottom: '1px solid #f1f5f9', paddingBottom: 12 }}>Change Password</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="vol-form-group" style={{ position: 'relative' }}>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-2">New Password</label>
                            <input
                                type={showPassword ? 'text' : 'password'}
                                className="form-control"
                                placeholder="••••••••"
                                value={profileUpdates.new_password}
                                onChange={e => setProfileUpdates({ ...profileUpdates, new_password: e.target.value })}
                            />
                            <button type="button" className="vol-pw-toggle" onClick={() => setShowPassword(!showPassword)}>
                                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                        </div>
                        <div className="vol-form-group">
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Confirm Password</label>
                            <input
                                type={showPassword ? 'text' : 'password'}
                                className="form-control"
                                placeholder="••••••••"
                                value={profileUpdates.confirm_password}
                                onChange={e => setProfileUpdates({ ...profileUpdates, confirm_password: e.target.value })}
                            />
                        </div>
                    </div>
                    <div className="flex justify-end mt-6 pt-4 border-t border-slate-50">
                        <button 
                            className="primary-btn" 
                            onClick={handleUpdatePassword}
                            disabled={savingPassword}
                        >
                            <CheckCircle2 size={16} /> {savingPassword ? 'Updating...' : 'Update Password'}
                        </button>
                    </div>
                </div>
            </div>

            {/* Viewer Modals */}
            {showPicModal && (
                <div className="vol-image-viewer-overlay" onClick={() => setShowPicModal(false)}>
                    <div className="vol-image-viewer-card" onClick={e => e.stopPropagation()}>
                        <div className="vol-viewer-header">
                            <span>Profile Photo</span>
                            <button onClick={() => setShowPicModal(false)}><X size={20} /></button>
                        </div>
                        <div className="vol-viewer-body">
                            <img src={picPreview} alt="Profile Large" />
                        </div>
                    </div>
                </div>
            )}
            {showIdModal && (
                <div className="vol-image-viewer-overlay" onClick={() => setShowIdModal(false)}>
                    <div className="vol-image-viewer-card" onClick={e => e.stopPropagation()}>
                        <div className="vol-viewer-header">
                            <span>ID Document</span>
                            <button onClick={() => setShowIdModal(false)}><X size={20} /></button>
                        </div>
                        <div className="vol-viewer-body">
                            <img src={idPreview} alt="ID Large" />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );

    const renderActiveSection = () => {
        switch (activeSection) {
            case 'Home': return renderHome();
            case 'Nearby Elder': return renderNearbyElders();
            case 'Active Users': return renderActiveUsers();
            case 'History': return renderHistory();
            case 'Visited Patient': return renderVisitedPatients();
            case 'Profile': return renderProfile();
            default: return renderHome();
        }
    };

    const renderDashboard = () => {
        if (loading) return (
            <div className="flex-center h-screen bg-white">
                <div className="text-center">
                    <div className="loading-spinner mx-auto mb-4"></div>
                    <p style={{ color: 'var(--text-muted)' }}>Initializing Volunteer Portal...</p>
                </div>
            </div>
        );

        return (
            <div className="vol-dashboard-wrapper" id="dashboard">
                <main className="volunteer-layout">
                    {renderSidebar()}
                    <section className="volunteer-main-content">
                        {renderActiveSection()}
                    </section>
                </main>

                {/* SOS Popup */}
                {showSosPopup && <SosPopup alerts={sosAlerts} onDismiss={dismissSos} />}

                {/* Chat Panel */}
                {chatElder && (
                    <ChatPanel
                        elder={chatElder}
                        volunteerId={user?.id}
                        onClose={() => setChatElder(null)}
                        baseUrl={baseUrl}
                    />
                )}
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
                    <VolunteerServicesSection />
                    <ContentSection />
                    <ContactSection />
                </>
            )}
            {!showDashboard && <Footer />}
        </div>
    );
};

export default VolunteerDashboard;
