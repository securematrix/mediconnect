import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
    LayoutDashboard, Droplets, Package, Activity, Users,
    Bell, User, LogOut, MapPin, Phone, Plus, Truck,
    AlertTriangle, Check, X, RefreshCcw, History, Trash2,
    ShieldAlert, Clock, ChevronRight, TrendingUp, Building2, Calendar,
    Settings, Eye, Camera, ShieldCheck, FileText, CheckCircle2, Info, Heart, EyeOff
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import BloodRequestChatPanel from '../../components/BloodRequestChatPanel';
import { validatePhone, validateName, sanitizePhone, sanitizeName, PHONE_ERROR_MESSAGE, NAME_ERROR_MESSAGE } from '../../utils/validation';
import api from '../../services/api';
import Header from '../../components/landing/Header';
import Footer from '../../components/landing/Footer';
import HeroSlider from '../../components/landing/HeroSlider';
import AboutSection from '../../components/landing/AboutSection';
import HospitalServicesSection from '../../components/landing/HospitalServicesSection';
import ContentSection from '../../components/landing/ContentSection';
import ContactSection from '../../components/landing/ContactSection';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import '../../styles/VolunteerDashboard.css';
import '../../styles/HospitalDashboard.css';
import '../../styles/ImageManagement.css';


const KERALA_DISTRICTS = [
    "Alappuzha", "Ernakulam", "Idukki", "Kannur", "Kasaragod", "Kollam",
    "Kottayam", "Kozhikode", "Malappuram", "Palakkad", "Pathanamthitta",
    "Thiruvananthapuram", "Thrissur", "Wayanad"
];

// --- ADD BLOOD STOCK MODAL ----------------------------------------------------
const AddBloodModal = ({ onClose, onSave }) => {
    const [form, setForm] = useState({
        blood_group: 'A+',
        quantity: '',
        expiry_date: ''
    });
    const blood_groups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!form.quantity || !form.expiry_date) return;
        onSave({
            ...form,
            quantity: parseInt(form.quantity),
            collection_date: new Date().toISOString(),
            expiry_date: new Date(form.expiry_date).toISOString()
        });
    };

    return (
        <div className="hosp-modal-overlay">
            <div className="hosp-modal">
                <div className="hosp-modal-title">
                    <Droplets size={18} style={{ color: '#ef4444' }} /> Add Blood Stock
                </div>
                <form onSubmit={handleSubmit}>
                    <div className="hosp-form-group">
                        <label>Blood Group</label>
                        <select value={form.blood_group} onChange={e => setForm({ ...form, blood_group: e.target.value })}>
                            {blood_groups.map(g => <option key={g}>{g}</option>)}
                        </select>
                    </div>
                    <div className="hosp-form-group">
                        <label>Quantity (Units)</label>
                        <input type="number" min="1" required placeholder="e.g. 10"
                            value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })} />
                    </div>
                    <div className="hosp-form-group">
                        <label>Expiry Date</label>
                        <input type="date" required value={form.expiry_date}
                            onChange={e => setForm({ ...form, expiry_date: e.target.value })} />
                    </div>
                    <div className="hosp-modal-actions">
                        <button type="button" className="hosp-btn-cancel" onClick={onClose}>Cancel</button>
                        <button type="submit" className="hosp-btn-primary">Add Stock</button>
                    </div>
                </form>
            </div>
        </div>
    );
};

// --- BLOOD STOCK MODAL ------------------------------------------------------------
const BloodStockModal = ({ bloodStock, onClose, onReduce }) => {
    const summary = bloodStock.reduce((acc, item) => {
        if (item.status === 'Available') {
            acc[item.blood_group] = (acc[item.blood_group] || 0) + item.quantity;
        }
        return acc;
    }, {});

    const blood_groups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
    const [reduceAmounts, setReduceAmounts] = useState({});

    return (
        <div className="hosp-modal-overlay">
            <div className="hosp-modal" style={{ maxWidth: '500px' }}>
                <div className="hosp-modal-title">
                    <Activity size={18} style={{ color: '#ef4444' }} /> Total Blood Stock Reference
                </div>
                <div className="hosp-table-wrap" style={{ maxHeight: '400px', overflowY: 'auto' }}>
                    <table className="hosp-table">
                        <thead>
                            <tr>
                                <th>Blood Group</th>
                                <th>Total Units Available</th>
                                <th>Manual Deduction</th>
                            </tr>
                        </thead>
                        <tbody>
                            {blood_groups.map(bg => (
                                <tr key={bg}>
                                    <td><div className="hosp-blood-badge">{bg}</div></td>
                                    <td style={{ fontWeight: 700 }}>{summary[bg] || 0} Units</td>
                                    <td>
                                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                                            <input
                                                type="number"
                                                min="1"
                                                max={summary[bg] || 0}
                                                disabled={!summary[bg]}
                                                placeholder="Qty"
                                                style={{ width: '60px', padding: '4px', border: '1px solid #e2e8f0', borderRadius: '6px' }}
                                                value={reduceAmounts[bg] || ''}
                                                onChange={e => setReduceAmounts({ ...reduceAmounts, [bg]: e.target.value })}
                                            />
                                            <button
                                                disabled={!summary[bg] || !reduceAmounts[bg] || parseInt(reduceAmounts[bg]) <= 0 || parseInt(reduceAmounts[bg]) > summary[bg]}
                                                className="hosp-btn-primary"
                                                type="button"
                                                style={{ padding: '4px 10px', width: 'auto' }}
                                                onClick={() => {
                                                    onReduce(bg, parseInt(reduceAmounts[bg]));
                                                    setReduceAmounts({ ...reduceAmounts, [bg]: '' });
                                                }}
                                            >
                                                −
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <div className="hosp-modal-actions mt-4">
                    <button type="button" className="hosp-btn-cancel" style={{ width: '100%', margin: 0 }} onClick={onClose}>Close</button>
                </div>
            </div>
        </div>
    );
};



// --- MAIN COMPONENT -----------------------------------------------------------
const HospitalDashboard = () => {
    const { user, logout, updateUser } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const [activeSection, setActiveSection] = useState('Overview');
    const [loading, setLoading] = useState(true);

    // Data states
    const [bloodStock, setBloodStock] = useState([]);
    const [history, setHistory] = useState([]);
    const [networkUsers, setNetworkUsers] = useState({ donors: [], receivers: [] });
    const [myCamps, setMyCamps] = useState([]);
    const [campDate, setCampDate] = useState({ start_date: '', end_date: '' });

    // Organ Bank States
    const [organsList, setOrgansList] = useState([]);
    const [showOrganWizard, setShowOrganWizard] = useState(false);
    const [showEligibilityInfo, setShowEligibilityInfo] = useState(false);
    const [realTimeErrors, setRealTimeErrors] = useState({});
    const [wizardStep, setWizardStep] = useState(1);
    const [organFormData, setOrganFormData] = useState({
        donationType: 'Organ', fullName: '', phone: '', address: '', district: '', place: '', bloodGroup: '',
        age: '', weight: '', idProof: null, organs: []
    });

    // Profile & Account Settings states
    const [profileData, setProfileData] = useState(null);
    const [profileForm, setProfileForm] = useState({
        name: '', phone: '', address: '', district: '', place: '', hospital_name: ''
    });
    const [passwordForm, setPasswordForm] = useState({ password: '', confirmPassword: '' });
    const [selectedProfilePic, setSelectedProfilePic] = useState(null);
    const [selectedIdProof, setSelectedIdProof] = useState(null);
    const [selectedRegCert, setSelectedRegCert] = useState(null);
    const [profilePicPreview, setProfilePicPreview] = useState(null);
    const [idProofPreview, setIdProofPreview] = useState(null);
    const [regCertPreview, setRegCertPreview] = useState(null);
    const [profilePhotoPath, setProfilePhotoPath] = useState(null);
    const [idProofPath, setIdProofPath] = useState(null);
    const [regCertPath, setRegCertPath] = useState(null);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [viewerModal, setViewerModal] = useState({ show: false, path: '', title: '' });

    useEffect(() => {
        // Map initially removed for hospital organ addition directly
    }, [activeSection, showOrganWizard, wizardStep]);

    // Organ Requests from donors
    const [organRequests, setOrganRequests] = useState([]);
    const [organBankTab, setOrganBankTab] = useState('inventory'); // 'inventory' | 'requests'
    const [organHistory, setOrganHistory] = useState([]);

    // Blood Requests states
    const [bloodRequests, setBloodRequests] = useState([]);
    const [hospBloodHistory, setHospBloodHistory] = useState([]);
    const [chatRequestId, setChatRequestId] = useState(null);


    // Modal states
    const [showBloodModal, setShowBloodModal] = useState(false);
    const [showBloodStockModal, setShowBloodStockModal] = useState(false);

    // Overview stats (derived)
    const bloodStockCount = bloodStock.length;

    // -- Fetch All Data ---------------------------------------------------------
    const fetchAll = useCallback(async () => {
        try {
            const endpoints = [
                api.get('/hospital/inventory/blood'),
                api.get('/hospital/inventory/history'),
                api.get('/hospital/network/users'),
                api.get('/hospital/inventory/organs'),
                api.get('/hospital/organ-requests'),
                api.get('/hospital/organ-history'),
                api.get('/hospital/blood-requests'),
                api.get('/hospital/blood-history'),
                api.get('/hospital/camps/my'),
                api.get('/hospital/profile')
            ];

            const results = await Promise.allSettled(endpoints);

            // Handle results individually to ensure partial success
            if (results[0].status === 'fulfilled') setBloodStock(results[0].value.data || results[0].value);
            if (results[1].status === 'fulfilled') setHistory(results[1].value.data || results[1].value);
            if (results[2].status === 'fulfilled') setNetworkUsers(results[2].value.data || results[2].value);
            if (results[3].status === 'fulfilled') setOrgansList(results[3].value.data || results[3].value);
            if (results[4].status === 'fulfilled') setOrganRequests(results[4].value.data || results[4].value);
            if (results[5].status === 'fulfilled') setOrganHistory(results[5].value.data || results[5].value);
            if (results[6].status === 'fulfilled') setBloodRequests(results[6].value.data || results[6].value);
            if (results[7].status === 'fulfilled') setHospBloodHistory(results[7].value.data || results[7].value);
            if (results[8].status === 'fulfilled') setMyCamps(results[8].value.data || results[8].value);
            
            if (results[9].status === 'fulfilled') {
                const profile = results[9].value.data || results[9].value;
                setProfileData(profile);
                setProfileForm({
                    name: profile.name || '',
                    phone: profile.phone || '',
                    address: profile.address || '',
                    district: profile.district || '',
                    place: profile.place || '',
                    hospital_name: profile.hospital_name || ''
                });
                setProfilePhotoPath(profile.profile_pic);
                setIdProofPath(profile.id_proof_path);
                setRegCertPath(profile.registration_certificate_path);
            }
        } catch (err) {
            console.error('Critical Hospital Dashboard fetch error:', err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchAll();
        const interval = setInterval(fetchAll, 10000);
        return () => clearInterval(interval);
    }, [fetchAll]);

    const handleAction = async (endpoint, data = {}, method = 'POST') => {
        try {
            let res;
            if (method === 'POST') {
                res = await api.post(endpoint, data);
            } else if (method === 'PUT') {
                res = await api.put(endpoint, data);
            } else if (method === 'DELETE') {
                res = await api.delete(endpoint, { data });
            }
            if (res && res.success) {
                alert(res.message || 'Action completed.');
                fetchAll();
            }
        } catch (err) {
            alert(err?.response?.data?.message || 'Operation failed. Please try again.');
        }
    };

    const handleProfileInputChange = (e) => {
        const { name, value } = e.target;
        let processedValue = value;
        const newErrors = { ...realTimeErrors };

        if (name === 'name' || name === 'hospital_name') {
            processedValue = sanitizeName(value);
            if (processedValue.length > 0 && !validateName(processedValue)) newErrors[name] = NAME_ERROR_MESSAGE;
            else delete newErrors[name];
        } else if (name === 'phone') {
            processedValue = sanitizePhone(value);
            if (processedValue.length > 0 && processedValue.length !== 10) newErrors[name] = "Phone number must be exactly 10 digits";
            else delete newErrors[name];
        }

        setRealTimeErrors(newErrors);
        setProfileForm(prev => ({ ...prev, [name]: processedValue }));
    };

    const handleProfileUpdate = async (e) => {
        e.preventDefault();
        try {
            const res = await api.put('/hospital/profile', profileForm);
            if (res.success) {
                alert('Profile updated successfully!');
                const updatedUser = { ...user, ...profileForm };
                updateUser(updatedUser);
                fetchAll();
            }
        } catch (err) {
            alert(err.response?.data?.message || 'Update failed');
        }
    };

    const handlePasswordUpdate = async (e) => {
        e.preventDefault();
        if (passwordForm.password !== passwordForm.confirmPassword) {
            alert('Passwords do not match');
            return;
        }
        try {
            const res = await api.put('/auth/change-password', { password: passwordForm.password });
            if (res.success) {
                alert('Password updated successfully!');
                setPasswordForm({ password: '', confirmPassword: '' });
            }
        } catch (err) {
            alert(err.response?.data?.message || 'Update failed');
        }
    };

    const handleProfilePicChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setSelectedProfilePic(file);
            setProfilePicPreview(URL.createObjectURL(file));
        }
    };

    const handleIdProofChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setSelectedIdProof(file);
            setIdProofPreview(URL.createObjectURL(file));
        }
    };
    
    const handleRegCertChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setSelectedRegCert(file);
            setRegCertPreview(URL.createObjectURL(file));
        }
    };

    const handleSaveProfilePic = async () => {
        if (!selectedProfilePic) return;
        const formData = new FormData();
        formData.append('profile_pic', selectedProfilePic);
        try {
            const res = await api.put('/hospital/update-profile-picture', formData);
            if (res.success) {
                alert('Profile picture updated!');
                updateUser({ profile_photo_path: res.path });
                setSelectedProfilePic(null);
                setProfilePicPreview(null);
                fetchAll();
            }
        } catch (err) {
            alert('Upload failed');
        }
    };

    const handleSaveIdProof = async () => {
        if (!selectedIdProof) return;
        const formData = new FormData();
        formData.append('id_proof', selectedIdProof);
        try {
            const res = await api.put('/hospital/update-id-proof', formData);
            if (res.success) {
                alert('ID proof updated!');
                setSelectedIdProof(null);
                setIdProofPreview(null);
                fetchAll();
            } else {
                alert(res.message || 'Upload failed');
            }
        } catch (err) {
            alert('Upload failed');
        }
    };

    const handleSaveRegCert = async () => {
        if (!selectedRegCert) return;
        const formData = new FormData();
        formData.append('reg_cert', selectedRegCert);
        try {
            const res = await api.put('/hospital/update-reg-cert', formData);
            if (res.success) {
                alert('Registration certificate updated!');
                setSelectedRegCert(null);
                setRegCertPreview(null);
                fetchAll();
            }
        } catch (err) {
            alert('Upload failed');
        }
    };

    const buildUrl = (path) => {
        if (!path) return null;
        if (path.startsWith('http')) return path;
        return `http://localhost:5000/${path}`;
    };

    const renderDocumentView = (path, alt) => {
        if (!path) return <div style={{ color: '#94a3b8', padding: '20px', textAlign: 'center' }}>Document not available</div>;
        const isPdf = path.toLowerCase().endsWith('.pdf');
        const url = buildUrl(path);

        if (isPdf) {
            return (
                <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{ height: '70vh', background: '#fff', borderRadius: 12, overflow: 'hidden', position: 'relative' }}>
                        <iframe
                            src={`${url}#toolbar=0`}
                            title={alt}
                            style={{ width: '100%', height: '100%', border: 'none' }}
                        />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'center' }}>
                        <a 
                            href={url} 
                            target="_blank" 
                            rel="noreferrer" 
                            style={{ 
                                display: 'inline-flex', 
                                alignItems: 'center', 
                                gap: 6, 
                                color: '#38bdf8', 
                                fontSize: '0.85rem', 
                                fontWeight: 600, 
                                padding: '8px 16px', 
                                background: 'rgba(56,189,248,0.1)', 
                                borderRadius: 8,
                                textDecoration: 'none',
                                transition: 'all 0.2s'
                            }}
                        >
                            <Eye size={14} /> View in Full Screen / New Tab
                        </a>
                    </div>
                </div>
            );
        }

        return (
            <img
                src={url}
                alt={alt}
                style={{ maxWidth: '100%', maxHeight: '75vh', objectFit: 'contain', borderRadius: 12, boxShadow: '0 10px 30px rgba(0,0,0,0.3)' }}
                onError={(e) => {
                    e.target.style.display = 'none';
                    e.target.nextSibling.style.display = 'block';
                }}
            />
        );
    };

    const handleLogout = () => { logout(); navigate('/'); };

    // -- SIDEBAR ----------------------------------------------------------------
    const navItems = [
        { id: 'Overview', icon: LayoutDashboard, label: 'Overview' },
        { id: 'Blood Bank', icon: Droplets, label: 'Blood Bank' },
        { id: 'Blood Requests', icon: Heart, label: 'Blood Requests' },
        { id: 'Blood History', icon: History, label: 'Blood History' },
        { id: 'Organ Bank', icon: Heart, label: 'Organ Bank' },
        { id: 'Organ History', icon: History, label: 'Organ History' },
        { id: 'Users', icon: Users, label: 'Users' },
        { id: 'Add Camp', icon: Calendar, label: 'Add Camp' },
        { id: 'Profile', icon: User, label: 'Profile' },
        { id: 'Settings', icon: Settings, label: 'Account Settings' },
    ];

    const renderSidebar = () => (
        <div className="volunteer-sidebar">
            <div className="hosp-sidebar-header">
                <div className="hosp-sidebar-icon">
                    <Building2 size={22} />
                </div>
                <div>
                    <div className="hosp-sidebar-name">{user?.name || user?.full_name || 'Hospital'}</div>
                    <div className="hosp-sidebar-district">{user?.district || 'District'}</div>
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
                            <span className="vol-sos-sidebar-badge blink">{item.badge}</span>
                        )}
                    </button>
                ))}

                <button className="sidebar-item logout-item" onClick={handleLogout}>
                    <LogOut size={18} />
                    <span>Logout</span>
                </button>
            </nav>
        </div>
    );

    // -- OVERVIEW ---------------------------------------------------------------
    const renderOverview = () => {
        // Calculations
        const totalBloodUnitsAvailable = bloodStock.reduce((acc, curr) => 
            curr.status === 'Available' ? acc + curr.quantity : acc, 0
        );
        const activeBloodReqs = bloodRequests.filter(r => r.status === 'Pending').length;
        const activeOrganReqs = organRequests.filter(r => r.status === 'Pending').length;
        const totalActiveReqs = activeBloodReqs + activeOrganReqs;
        const upcomingCamps = myCamps.filter(c => new Date(c.start_date) > new Date()).length;
        const totalUsers = (networkUsers?.donors?.length || 0) + (networkUsers?.receivers?.length || 0);

        // Blood distribution for chart
        const bloodDist = bloodStock.reduce((acc, curr) => {
            if (curr.status === 'Available') {
                acc[curr.blood_group] = (acc[curr.blood_group] || 0) + curr.quantity;
            }
            return acc;
        }, {});
        
        const chartData = Object.keys(bloodDist).map(bg => ({
            name: bg,
            value: bloodDist[bg]
        })).sort((a, b) => b.value - a.value);

        return (
            <div className="hosp-fade-in">
                {/* Welcome Section */}
                <div className="hosp-welcome-banner">
                    <div className="hosp-welcome-text">
                        <span>{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</span>
                        <h1>Welcome back, {user?.hospital_name || user?.name || 'Medical Center'}</h1>
                        <p>Your healthcare network is active. Here is your situational overview.</p>
                    </div>
                    <div className="hosp-welcome-stats">
                        <div className="hosp-mini-stat">
                            <span className="hosp-mini-val">{totalActiveReqs}</span>
                            <span className="hosp-mini-label">Pending Requests</span>
                        </div>
                    </div>
                </div>

                <div className="hosp-stat-grid">
                    {[
                        { label: 'Total Available Units', value: totalBloodUnitsAvailable, icon: Droplets, color: 'hosp-icon-red' },
                        { label: 'Active Requests', value: totalActiveReqs, icon: Activity, color: 'hosp-icon-blue' },
                        { label: 'Upcoming Camps', value: upcomingCamps, icon: Calendar, color: 'hosp-icon-teal' },
                        { label: 'Network Users', value: totalUsers, icon: Users, color: 'hosp-icon-green' },
                    ].map(s => (
                        <div key={s.label} className="hosp-stat-card premium">
                            <div className={`hosp-stat-icon ${s.color}`}><s.icon size={22} /></div>
                            <div>
                                <div className="hosp-stat-value">{s.value}</div>
                                <div className="hosp-stat-label">{s.label}</div>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="hosp-overview-layout">
                    {/* Main Content Area */}
                    <div className="hosp-main-overview">
                        <div className="hosp-card">
                            <div className="hosp-card-title">
                                <TrendingUp size={18} style={{ color: '#0d9488' }} /> 
                                Inventory Distribution (Available Units)
                            </div>
                            <div className="hosp-overview-chart-container">
                                {chartData.length > 0 ? (
                                    <ResponsiveContainer width="100%" height={250}>
                                        <AreaChart data={chartData}>
                                            <defs>
                                                <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="5%" stopColor="#0d9488" stopOpacity={0.1}/>
                                                    <stop offset="95%" stopColor="#0d9488" stopOpacity={0}/>
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 12}} />
                                            <YAxis axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 12}} />
                                            <Tooltip 
                                                contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)'}}
                                            />
                                            <Area type="monotone" dataKey="value" stroke="#0d9488" strokeWidth={3} fillOpacity={1} fill="url(#colorValue)" />
                                        </AreaChart>
                                    </ResponsiveContainer>
                                ) : (
                                    <div className="hosp-empty" style={{ padding: '40px 0' }}>No inventory data to display yet.</div>
                                )}
                            </div>
                        </div>

                        <div className="hosp-card mt-6">
                            <div className="hosp-card-title">
                                <Bell size={18} style={{ color: '#ef4444' }} /> 
                                Urgent Attention Required
                            </div>
                            <div className="hosp-mini-list">
                                {bloodRequests.filter(r => r.status === 'Pending').slice(0, 3).length === 0 && 
                                 organRequests.filter(r => r.status === 'Pending').slice(0, 3).length === 0 ? (
                                    <div className="hosp-empty-mini">No pending urgent requests.</div>
                                ) : (
                                    <>
                                        {bloodRequests.filter(r => r.status === 'Pending').slice(0, 2).map((req, idx) => (
                                            <div key={`blood-${idx}`} className="hosp-mini-item">
                                                <div className="hosp-mini-bg">{req.blood_group}</div>
                                                <div className="hosp-mini-info">
                                                    <div className="hosp-mini-name">{req.patient_name || req.requester_name}</div>
                                                    <div className="hosp-mini-sub">Blood Request · {req.units || 1} Units Needed</div>
                                                </div>
                                                <button className="hosp-mini-btn" onClick={() => setActiveSection('Blood Requests')}>Manage</button>
                                            </div>
                                        ))}
                                        {organRequests.filter(r => r.status === 'Pending').slice(0, 1).map((req, idx) => (
                                            <div key={`organ-${idx}`} className="hosp-mini-item">
                                                <div className="hosp-mini-bg" style={{ background: '#fdf2f8', color: '#ec4899' }}>
                                                    <Heart size={16} />
                                                </div>
                                                <div className="hosp-mini-info">
                                                    <div className="hosp-mini-name">{req.requester_name}</div>
                                                    <div className="hosp-mini-sub">Organ Request · {(req.organs_requested || []).join(', ')}</div>
                                                </div>
                                                <button className="hosp-mini-btn" onClick={() => setActiveSection('Organ Bank')}>Manage</button>
                                            </div>
                                        ))}
                                    </>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Sidebar Area */}
                    <div className="hosp-side-overview">
                        <div className="hosp-card">
                            <div className="hosp-card-title">Quick Actions</div>
                            <div className="hosp-action-grid">
                                {[
                                    { label: 'Add Stock', icon: Droplets, color: '#ef4444', section: 'Blood Bank' },
                                    { label: 'Organ Bank', icon: Heart, color: '#ec4899', section: 'Organ Bank' },
                                    { label: 'Schedule Camp', icon: Calendar, color: '#0d9488', section: 'Add Camp' },
                                    { label: 'View Network', icon: Users, color: '#2563eb', section: 'Users' }
                                ].map(action => (
                                    <button 
                                        key={action.label} 
                                        className="hosp-quick-tile"
                                        onClick={() => setActiveSection(action.section)}
                                    >
                                        <div className="hosp-tile-icon" style={{ backgroundColor: `${action.color}15`, color: action.color }}>
                                            <action.icon size={20} />
                                        </div>
                                        <span>{action.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="hosp-card mt-6">
                            <div className="hosp-card-title">Recent Activity Log</div>
                            <div className="hosp-activity-feed">
                                {history.length === 0 ? (
                                    <div className="hosp-empty-mini">No recent activity recorded.</div>
                                ) : history.slice(0, 5).map((h, i) => (
                                    <div key={i} className="hosp-feed-item">
                                        <div className="hosp-feed-indicator"></div>
                                        <div className="hosp-feed-content">
                                            <p className="hosp-feed-action">{h.action}</p>
                                            <p className="hosp-feed-time">{h.timestamp ? new Date(h.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : 'Just now'}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    // -- BLOOD BANK -------------------------------------------------------------
    const renderBloodBank = () => (
        <div className="hosp-fade-in">
            {showBloodModal && (
                <AddBloodModal
                    onClose={() => setShowBloodModal(false)}
                    onSave={async (data) => {
                        setShowBloodModal(false);
                        await handleAction('/hospital/inventory/blood/add', data);
                    }}
                />
            )}
            {showBloodStockModal && (
                <BloodStockModal
                    bloodStock={bloodStock}
                    onClose={() => setShowBloodStockModal(false)}
                    onReduce={async (bg, qty) => {
                        await handleAction('/hospital/inventory/blood/reduce', { blood_group: bg, quantity: qty });
                    }}
                />
            )}

            <div className="hosp-section-header">
                <h2 className="hosp-section-title"><Droplets size={20} style={{ color: '#ef4444' }} /> Blood Inventory</h2>
                <div style={{ display: 'flex', gap: 10 }}>
                    <button className="hosp-btn-cancel" style={{ maxWidth: 150, padding: '8px 16px', background: '#fff', border: '1px solid #e2e8f0', color: '#1e293b' }} onClick={() => setShowBloodStockModal(true)}>
                        <Activity size={16} style={{ display: 'inline', marginRight: 6 }} /> Blood Stock
                    </button>
                    <button className="hosp-btn-primary" style={{ maxWidth: 150 }} onClick={() => setShowBloodModal(true)}>
                        <Plus size={16} style={{ display: 'inline', marginRight: 6 }} />Add Stock
                    </button>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 280px', gap: 20 }}>
                {/* Stock Table */}
                <div className="hosp-card" style={{ padding: 0, overflow: 'hidden' }}>
                    <div style={{ padding: '16px 20px', borderBottom: '1px solid #f1f5f9' }}>
                        <div className="hosp-card-title" style={{ marginBottom: 0 }}>Stock & Expiry Monitor</div>
                    </div>
                    <div className="hosp-table-wrap">
                        <table className="hosp-table">
                            <thead>
                                <tr>
                                    <th>Blood Group</th>
                                    <th>Units</th>
                                    <th>Collected</th>
                                    <th>Expiry</th>
                                    <th>Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {bloodStock.length === 0 ? (
                                    <tr><td colSpan="5" style={{ textAlign: 'center', padding: 40, color: '#94a3b8' }}>
                                        No blood stock entries yet. Click "Add Stock" to begin.
                                    </td></tr>
                                ) : bloodStock.map(item => (
                                    <tr key={item._id}>
                                        <td>
                                            <div className="hosp-blood-badge">{item.blood_group}</div>
                                        </td>
                                        <td style={{ fontWeight: 700 }}>{item.quantity} Units</td>
                                        <td style={{ fontSize: '0.78rem', color: '#64748b' }}>
                                            {item.collection_date ? new Date(item.collection_date).toLocaleDateString() : '-'}
                                        </td>
                                        <td>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                                <span className={`hosp-alert-badge hosp-alert-${item.alert_level || 'safe'}`}>
                                                    {item.alert_level === 'critical' ? '≤3 Days' :
    item.alert_level === 'warning' ? '≤5 Days' :
        item.alert_level === 'info' ? '≤7 Days' : 'Safe'}
                                                </span>
                                                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                                                    {item.expiry_date ? new Date(item.expiry_date).toLocaleDateString() : '-'}
                                                </span>
                                            </div>
                                        </td>
                                        <td>
                                            <span className={`hosp-status ${item.status === 'Available' ? 'hosp-status-available' :
                                                item.status === 'Expired' ? 'hosp-status-expired' :
                                                    item.status === 'Reserved' ? 'hosp-status-pending' : 'hosp-status-active'}`}>
                                                {item.status}
                                            </span>
                                            {item.status === 'Expired' && (
                                                <button
                                                    style={{ marginLeft: 12, background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', padding: 4 }}
                                                    onClick={() => {
                                                        if (window.confirm('Delete this expired entry?')) {
                                                            handleAction(`/hospital/inventory/blood/${item._id}`, {}, 'DELETE');
                                                        }
                                                    }}
                                                    title="Delete expired stock"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Trends Panel */}
                <div>
                    <div className="hosp-card" style={{ marginBottom: 16 }}>
                        <div className="hosp-card-title"><TrendingUp size={16} style={{ color: '#0d9488' }} /> Blood Trends</div>
                        <div className="hosp-chart-wrap">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={bloodStock.slice(0, 6).map(s => ({ name: s.blood_group, qty: s.quantity }))}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                    <XAxis dataKey="name" fontSize={10} />
                                    <YAxis fontSize={10} />
                                    <Tooltip />
                                    <Area type="monotone" dataKey="qty" stroke="#ef4444" fill="#fee2e2" strokeWidth={2} />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Low stock alert */}
                    {bloodStock.some(b => b.alert_level === 'critical') && (
                        <div style={{
                            padding: '14px 16px', background: '#fef2f2',
                            border: '1.5px solid #fecaca', borderRadius: 14
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                                <AlertTriangle size={16} style={{ color: '#ef4444' }} />
                                <span style={{ fontWeight: 800, fontSize: '0.78rem', color: '#b91c1c', textTransform: 'uppercase' }}>
                                    Critical Stock Alert
                                </span>
                            </div>
                            <p style={{ fontSize: '0.8rem', color: '#dc2626', margin: 0 }}>
                                Some blood groups expire within 3 days. Take immediate action.
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );

    // -- EQUIPMENT --------------------------------------------------------------
    // Removed equipment section


    // -- USERS ------------------------------------------------------------------
    const renderUsers = () => (
        <div className="hosp-fade-in">
            <h2 className="hosp-section-title" style={{ marginBottom: 20 }}>
                <Users size={20} style={{ color: '#0d9488' }} /> Users Network
            </h2>
            <div className="hosp-two-col">
                {/* Donors */}
                <div className="hosp-card">
                    <div className="hosp-card-title">
                        <Droplets size={16} style={{ color: '#ef4444' }} /> Donors Directory
                        <span style={{ marginLeft: 'auto', fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600 }}>
                            {networkUsers.donors.length} total
                        </span>
                    </div>
                    <div className="hosp-user-grid">
                        {networkUsers.donors.length === 0 ? (
                            <p style={{ color: '#94a3b8', fontSize: '0.83rem', padding: '20px 0' }}>No donors found in network.</p>
                        ) : networkUsers.donors.map(u => (
                            <div key={u._id} className="hosp-user-card">
                                <div>
                                    <div className="hosp-user-name">{u.full_name || u.name}</div>
                                    <div className="hosp-user-meta">
                                        <MapPin size={12} /> {u.district || 'N/A'}
                                        {u.phone && <><Phone size={12} /> {u.phone}</>}
                                    </div>
                                </div>
                                <span className="hosp-blood-group-tag">{u.blood_group || '-'}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Receivers */}
                <div className="hosp-card">
                    <div className="hosp-card-title">
                        <Activity size={16} style={{ color: '#2563eb' }} /> Receivers Directory
                        <span style={{ marginLeft: 'auto', fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600 }}>
                            {networkUsers.receivers.length} total
                        </span>
                    </div>
                    <div className="hosp-user-grid">
                        {networkUsers.receivers.length === 0 ? (
                            <p style={{ color: '#94a3b8', fontSize: '0.83rem', padding: '20px 0' }}>No receivers found in network.</p>
                        ) : networkUsers.receivers.map(u => (
                            <div key={u._id} className="hosp-user-card" style={{ borderColor: '#f1f5f9' }}>
                                <div>
                                    <div className="hosp-user-name">{u.full_name || u.name}</div>
                                    <div className="hosp-user-meta">
                                        <MapPin size={12} /> {u.district || 'N/A'}
                                        {u.phone && <><Phone size={12} /> {u.phone}</>}
                                    </div>
                                </div>
                                <span className="hosp-blood-group-tag" style={{ color: '#2563eb' }}>{u.blood_group || '-'}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );



    // -- PROFILE ----------------------------------------------------------------
    const renderProfile = () => (
        <div className="section-content animate-fade-in py-6">
            <div style={{ maxWidth: 900, margin: '0 auto' }}>
                {/* Header */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 }}>
                    <div>
                        <h1 style={{ margin: 0, fontSize: '1.6rem', fontWeight: 900, color: '#1e293b' }}>Hospital Profile</h1>
                        <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: '0.875rem' }}>View hospital details, photo, and registration documents</p>
                    </div>
                    <button
                        onClick={() => setActiveSection('Settings')}
                        style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#0d9488', color: '#fff', border: 'none', borderRadius: 10, padding: '10px 20px', fontWeight: 700, fontSize: '0.875rem', cursor: 'pointer' }}
                    >
                        <Settings size={16} /> Edit in Settings
                    </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 24 }}>
                    {/* Left: Photos */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                        {/* Hospital Logo */}
                        <div className="card" style={{ textAlign: 'center', padding: '24px 20px' }}>
                            <div style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', color: '#94a3b8', marginBottom: 16 }}>Hospital Logo</div>
                            <div style={{ width: 100, height: 100, borderRadius: 12, margin: '0 auto 16px', overflow: 'hidden', background: 'linear-gradient(135deg, #0d9488, #0f766e)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                {profilePhotoPath ? (
                                    <img
                                        src={buildUrl(profilePhotoPath)}
                                        alt="Hospital Logo"
                                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                    />
                                ) : (
                                    <span style={{ color: '#fff', fontWeight: 900, fontSize: '2rem' }}>
                                        {profileForm.hospital_name ? profileForm.hospital_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() : 'H'}
                                    </span>
                                )}
                            </div>
                            <div style={{ fontWeight: 700, fontSize: '1.1rem', color: '#1e293b' }}>{profileForm.hospital_name || 'Hospital'}</div>
                            <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: 4 }}>{user?.email}</div>
                            {profilePhotoPath && (
                                <button onClick={() => setViewerModal({ show: true, path: profilePhotoPath, title: "Hospital Logo" })}
                                    style={{ marginTop: 12, display: 'inline-flex', alignItems: 'center', gap: 5, background: '#f0fdfa', color: '#0d9488', border: '1px solid #99f6e4', borderRadius: 8, padding: '6px 14px', fontWeight: 600, fontSize: '0.78rem', cursor: 'pointer' }}>
                                    <Eye size={14} /> View Logo
                                </button>
                            )}
                        </div>

                        {/* Verification Documents */}
                        <div className="card" style={{ padding: '24px 20px' }}>
                            <div style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', color: '#94a3b8', marginBottom: 16 }}>Verification Documents</div>
                            
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                                {/* Admin ID Proof */}
                                <div style={{ background: '#f8fafc', borderRadius: 12, padding: '12px 14px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: 12 }}>
                                    <div style={{ width: 40, height: 40, borderRadius: 8, background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <User size={20} color="#2563eb" />
                                    </div>
                                    <div style={{ flex: 1 }}>
                                        <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#1e293b' }}>Admin personal ID</div>
                                        <div style={{ fontSize: '0.7rem', color: '#64748b' }}>Identity Verification</div>
                                    </div>
                                    {idProofPath ? (
                                        <button onClick={() => setViewerModal({ show: true, path: idProofPath, title: "Admin ID Proof" })} style={{ background: '#2563eb', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 10px', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
                                            <Eye size={12} /> View
                                        </button>
                                    ) : (
                                        <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>Missing</span>
                                    )}
                                </div>

                                {/* Hospital Registration */}
                                <div style={{ background: '#f8fafc', borderRadius: 12, padding: '12px 14px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: 12 }}>
                                    <div style={{ width: 40, height: 40, borderRadius: 8, background: '#f0fdfa', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <FileText size={20} color="#0d9488" />
                                    </div>
                                    <div style={{ flex: 1 }}>
                                        <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#1e293b' }}>Registration Cert.</div>
                                        <div style={{ fontSize: '0.7rem', color: '#64748b' }}>Statutory License</div>
                                    </div>
                                    {regCertPath ? (
                                        <button onClick={() => setViewerModal({ show: true, path: regCertPath, title: "Registration Certificate" })} style={{ background: '#0d9488', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 10px', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
                                            <Eye size={12} /> View
                                        </button>
                                    ) : (
                                        <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>Missing</span>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right: Info */}
                    <div className="card" style={{ padding: 28 }}>
                        <div style={{ borderBottom: '1.5px solid #f1f5f9', paddingBottom: 16, marginBottom: 24 }}>
                            <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#1e293b' }}>Hospital Information</h2>
                            <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: '#94a3b8' }}>To edit details, go to Account Settings</p>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 20 }}>
                            {[
                                { label: 'Hospital Name', value: profileForm.hospital_name || '-', icon: Building2, color: '#0d9488' },
                                { label: 'Admin Name', value: profileForm.name || '-', icon: User, color: '#2563eb' },
                                { label: 'Phone Number', value: profileForm.phone || '-', icon: Phone, color: '#16a34a' },
                                { label: 'District', value: profileForm.district || '-', icon: MapPin, color: '#ef4444' },
                                { label: 'Place / City', value: profileForm.place || '-', icon: MapPin, color: '#7c3aed' },
                                { label: 'Email', value: user?.email || '-', icon: User, color: '#ea580c' },
                            ].map(item => (
                                <div key={item.label} style={{ background: '#f8fafc', borderRadius: 10, padding: '14px 16px', border: '1px solid #e2e8f0' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                                        <item.icon size={13} color={item.color} />
                                        <span style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em', color: '#94a3b8' }}>{item.label}</span>
                                    </div>
                                    <div style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.9rem' }}>{item.value}</div>
                                </div>
                            ))}
                        </div>
                        <div style={{ marginTop: 20, background: '#f8fafc', borderRadius: 10, padding: '14px 16px', border: '1px solid #e2e8f0' }}>
                            <div style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em', color: '#94a3b8', marginBottom: 6 }}>Full Address</div>
                            <div style={{ fontWeight: 600, color: '#475569', fontSize: '0.875rem', lineHeight: 1.6 }}>{profileForm.address || '-'}</div>
                        </div>
                        <div style={{ marginTop: 20, padding: '14px 16px', background: '#f0fdf4', borderRadius: 10, border: '1.5px solid #bbf7d0', display: 'flex', alignItems: 'center', gap: 10 }}>
                            <ShieldCheck size={16} color="#16a34a" />
                            <p style={{ margin: 0, fontSize: '0.8rem', color: '#15803d' }}>
                                This hospital account is <strong>verified</strong>. To update your details, visit <button onClick={() => setActiveSection('Settings')} style={{ background: 'none', border: 'none', color: '#0d9488', fontWeight: 700, cursor: 'pointer', padding: 0, fontSize: '0.8rem', textDecoration: 'underline' }}>Account Settings</button>.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );

    // -- SETTINGS ---------------------------------------------------------------
    const renderSettings = () => (
        <div className="section-content animate-fade-in py-6">
            <div style={{ maxWidth: 900, margin: '0 auto' }}>
                <div style={{ marginBottom: 28 }}>
                    <h1 style={{ margin: 0, fontSize: '1.6rem', fontWeight: 900, color: '#1e293b' }}>Account Settings</h1>
                    <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: '0.875rem' }}>Management your hospital profile and account security</p>
                </div>

                <div className="hosp-two-col gap-6" style={{ gridTemplateColumns: 'minmax(0, 1.2fr) minmax(0, 0.8fr)' }}>
                    {/* Left: Profile Info */}
                    <div className="card shadow-sm" style={{ padding: 24, border: '1px solid #f1f5f9' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20, borderBottom: '1px solid #f1f5f9', paddingBottom: 12 }}>
                            <div style={{ padding: 8, background: '#f0fdfa', borderRadius: 8 }}><User size={18} color="#0d9488" /></div>
                            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>Profile Information</h3>
                        </div>
                        <form onSubmit={handleProfileUpdate}>
                            <div className="form-group" style={{ marginBottom: 16 }}>
                                <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8, display: 'block' }}>Hospital Name</label>
                                <input type="text" name="hospital_name" className={`form-control ${realTimeErrors.hospital_name ? 'border-red-500' : ''}`} style={{ background: '#f8fafc' }} value={profileForm.hospital_name} onChange={handleProfileInputChange} required />
                                {realTimeErrors.hospital_name && <p style={{ color: 'red', fontSize: '0.7rem', marginTop: 4 }}>{realTimeErrors.hospital_name}</p>}
                            </div>
                            <div className="form-group" style={{ marginBottom: 16 }}>
                                <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8, display: 'block' }}>Admin Full Name</label>
                                <input type="text" name="name" className={`form-control ${realTimeErrors.name ? 'border-red-500' : ''}`} style={{ background: '#f8fafc' }} value={profileForm.name} onChange={handleProfileInputChange} required />
                                {realTimeErrors.name && <p style={{ color: 'red', fontSize: '0.7rem', marginTop: 4 }}>{realTimeErrors.name}</p>}
                            </div>
                            <div className="grid-2" style={{ gap: 16, marginBottom: 16 }}>
                                <div className="form-group">
                                    <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8, display: 'block' }}>Phone Number</label>
                                    <input type="tel" name="phone" className={`form-control ${realTimeErrors.phone ? 'border-red-500' : ''}`} style={{ background: '#f8fafc' }} value={profileForm.phone} onChange={handleProfileInputChange} required />
                                    {realTimeErrors.phone && <p style={{ color: 'red', fontSize: '0.7rem', marginTop: 4 }}>{realTimeErrors.phone}</p>}
                                </div>
                                <div className="form-group">
                                    <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8, display: 'block' }}>District</label>
                                    <select name="district" className="form-control" style={{ background: '#f8fafc' }} value={profileForm.district} onChange={e => setProfileForm({ ...profileForm, district: e.target.value })} required>
                                        <option value="">Select District</option>
                                        {KERALA_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div className="form-group" style={{ marginBottom: 16 }}>
                                <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8, display: 'block' }}>Place / City</label>
                                <input type="text" name="place" className="form-control" style={{ background: '#f8fafc' }} value={profileForm.place} onChange={e => setProfileForm({ ...profileForm, place: e.target.value })} required />
                            </div>
                            <div className="form-group" style={{ marginBottom: 24 }}>
                                <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8, display: 'block' }}>Full Address</label>
                                <textarea name="address" className="form-control" style={{ background: '#f8fafc' }} value={profileForm.address} onChange={e => setProfileForm({ ...profileForm, address: e.target.value })} required rows={2}></textarea>
                            </div>
                            <button type="submit" className="hosp-btn-primary" style={{ width: '100%', padding: '12px', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                                <CheckCircle2 size={16} /> Save Profile Details
                            </button>
                        </form>
                    </div>

                    {/* Right Column: Security & Photos */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                        {/* Security */}
                        <div className="card shadow-sm" style={{ padding: 24, border: '1px solid #f1f5f9' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20, borderBottom: '1px solid #fef2f2', paddingBottom: 12 }}>
                                <div style={{ padding: 8, background: '#fef2f2', borderRadius: 8 }}><ShieldCheck size={18} color="#ef4444" /></div>
                                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>Account Security</h3>
                            </div>
                            <form onSubmit={handlePasswordUpdate}>
                                <div className="form-group" style={{ marginBottom: 16 }}>
                                    <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8, display: 'block' }}>New Password</label>
                                    <div style={{ position: 'relative' }}>
                                        <input
                                            type={showNewPassword ? "text" : "password"}
                                            name="password"
                                            className="form-control"
                                            style={{ background: '#f8fafc', paddingRight: 40 }}
                                            value={passwordForm.password}
                                            onChange={e => setPasswordForm({ ...passwordForm, password: e.target.value })}
                                            placeholder="••••••••"
                                            required
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowNewPassword(!showNewPassword)}
                                            style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 4 }}
                                        >
                                            {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                        </button>
                                    </div>
                                </div>
                                <div className="form-group" style={{ marginBottom: 20 }}>
                                    <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8, display: 'block' }}>Confirm New Password</label>
                                    <div style={{ position: 'relative' }}>
                                        <input
                                            type={showConfirmPassword ? "text" : "password"}
                                            name="confirmPassword"
                                            className="form-control"
                                            style={{ background: '#f8fafc', paddingRight: 40 }}
                                            value={passwordForm.confirmPassword}
                                            onChange={e => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                                            placeholder="••••••••"
                                            required
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                            style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 4 }}
                                        >
                                            {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                        </button>
                                    </div>
                                </div>
                                <button type="submit" className="hosp-btn-primary" style={{ width: '100%', background: '#dc2626', borderColor: '#dc2626' }}>
                                    Update Password
                                </button>
                            </form>
                        </div>

                        {/* Photo Management */}
                        <div className="card shadow-sm" style={{ padding: 24, border: '1px solid #f1f5f9' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20, borderBottom: '1px solid #eff6ff', paddingBottom: 12 }}>
                                <div style={{ padding: 8, background: '#eff6ff', borderRadius: 8 }}><Camera size={18} color="#2563eb" /></div>
                                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>Media & Documents</h3>
                            </div>
                            
                            {/* Profile Pic */}
                            <div style={{ marginBottom: 24 }}>
                                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 12 }}>Hospital Logo</div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 16, background: '#f8fafc', borderRadius: 12, padding: 12, border: '1px solid #e2e8f0' }}>
                                    <div style={{ width: 56, height: 56, borderRadius: '50%', overflow: 'hidden', background: 'linear-gradient(135deg, #0d9488, #0f766e)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                        {(profilePicPreview || profilePhotoPath) ? (
                                            <img src={profilePicPreview || buildUrl(profilePhotoPath)} alt="Logo" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                        ) : (
                                            <Building2 size={24} color="#fff" />
                                        )}
                                    </div>
                                    <div style={{ flex: 1 }}>
                                        <input type="file" id="hosp-logo-upload-settings" hidden onChange={handleProfilePicChange} accept="image/*" />
                                        <div style={{ display: 'flex', gap: 8 }}>
                                            <label htmlFor="hosp-logo-upload-settings" style={{ padding: '6px 12px', background: '#eff6ff', color: '#2563eb', border: '1px solid #bfdbfe', borderRadius: 6, fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}>Change</label>
                                            {profilePhotoPath && <button type="button" onClick={() => setViewerModal({ show: true, path: profilePhotoPath, title: "Hospital Logo" })} style={{ padding: '6px 12px', background: '#fff', color: '#64748b', border: '1px solid #e2e8f0', borderRadius: 6, fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}>View</button>}
                                        </div>
                                    </div>
                                    {selectedProfilePic && (
                                        <button onClick={handleSaveProfilePic} style={{ padding: '6px 12px', background: '#16a34a', color: '#fff', border: 'none', borderRadius: 6, fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}>Save</button>
                                    )}
                                </div>
                            </div>

                            {/* ID Proof */}
                            <div style={{ marginBottom: 24 }}>
                                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 12 }}>Admin Personal ID Proof</div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 16, background: '#f8fafc', borderRadius: 12, padding: 12, border: '1px solid #e2e8f0' }}>
                                    <div style={{ width: 56, height: 56, borderRadius: 8, background: '#ede9fe', border: '1.5px dashed #c4b5fd', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, overflow: 'hidden' }}>
                                        {idProofPreview ? (
                                            selectedIdProof?.type === 'application/pdf' ? <FileText size={24} color="#7c3aed" /> : <img src={idProofPreview} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                        ) : idProofPath ? (
                                            idProofPath.toLowerCase().endsWith('.pdf') ? <FileText size={24} color="#7c3aed" /> : <img src={buildUrl(idProofPath)} alt="ID" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                        ) : (
                                            <User size={24} color="#7c3aed" />
                                        )}
                                    </div>
                                    <div style={{ flex: 1 }}>
                                        <input type="file" id="hosp-id-upload-settings" hidden onChange={handleIdProofChange} accept="image/*,.pdf" />
                                        <div style={{ display: 'flex', gap: 8 }}>
                                            <label htmlFor="hosp-id-upload-settings" style={{ padding: '6px 12px', background: '#faf5ff', color: '#7c3aed', border: '1px solid #e9d5ff', borderRadius: 6, fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}>Change</label>
                                            {idProofPath && <button type="button" onClick={() => setViewerModal({ show: true, path: idProofPath, title: "Admin ID Proof" })} style={{ padding: '6px 12px', background: '#fff', color: '#64748b', border: '1px solid #e2e8f0', borderRadius: 6, fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}>View</button>}
                                        </div>
                                    </div>
                                    {selectedIdProof && (
                                        <button onClick={handleSaveIdProof} style={{ padding: '6px 12px', background: '#7c3aed', color: '#fff', border: 'none', borderRadius: 6, fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}>Save</button>
                                    )}
                                </div>
                            </div>

                            {/* Reg Cert */}
                            <div>
                                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 12 }}>Registration Certificate</div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 16, background: '#f8fafc', borderRadius: 12, padding: 12, border: '1px solid #e2e8f0' }}>
                                    <div style={{ width: 56, height: 56, borderRadius: 8, background: '#f0fdf4', border: '1.5px dashed #bbf7d0', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, overflow: 'hidden' }}>
                                        {regCertPreview ? (
                                            selectedRegCert?.type === 'application/pdf' ? <FileText size={24} color="#16a34a" /> : <img src={regCertPreview} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                        ) : regCertPath ? (
                                            regCertPath.toLowerCase().endsWith('.pdf') ? <FileText size={24} color="#16a34a" /> : <img src={buildUrl(regCertPath)} alt="Cert" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                        ) : (
                                            <FileText size={24} color="#16a34a" />
                                        )}
                                    </div>
                                    <div style={{ flex: 1 }}>
                                        <input type="file" id="hosp-reg-upload-settings" hidden onChange={handleRegCertChange} accept="image/*,.pdf" />
                                        <div style={{ display: 'flex', gap: 8 }}>
                                            <label htmlFor="hosp-reg-upload-settings" style={{ padding: '6px 12px', background: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0', borderRadius: 6, fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}>Change</label>
                                            {regCertPath && <button type="button" onClick={() => setViewerModal({ show: true, path: regCertPath, title: "Registration Certificate" })} style={{ padding: '6px 12px', background: '#fff', color: '#64748b', border: '1px solid #e2e8f0', borderRadius: 6, fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}>View</button>}
                                        </div>
                                    </div>
                                    {selectedRegCert && (
                                        <button onClick={handleSaveRegCert} style={{ padding: '6px 12px', background: '#059669', color: '#fff', border: 'none', borderRadius: 6, fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}>Save</button>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );


    // -- ORGAN BANK -------------------------------------------------------------
    const handleOrganToggle = (organ) => {
        setOrganFormData(prev => ({
            ...prev,
            organs: prev.organs.includes(organ)
                ? prev.organs.filter(o => o !== organ)
                : [...prev.organs, organ]
        }));
    };

    const handleOrganInputChange = (e) => {
        const { name, value, type, checked, files } = e.target;
        
        let processedValue = value;
        const newErrors = { ...realTimeErrors };

        if (name === 'fullName') {
            processedValue = sanitizeName(value);
            if (processedValue.length > 0 && !validateName(processedValue)) newErrors[name] = NAME_ERROR_MESSAGE;
            else delete newErrors[name];
        } else if (name === 'phone') {
            processedValue = sanitizePhone(value);
            if (processedValue.length > 0 && processedValue.length !== 10) newErrors[name] = "Phone number must be exactly 10 digits";
            else delete newErrors[name];
        }

        setRealTimeErrors(newErrors);
        setOrganFormData(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : (type === 'file' ? files[0] : processedValue)
        }));
    };

    const handleOrganSubmit = async () => {
        if (!organFormData.fullName || !organFormData.phone || !organFormData.bloodGroup || !organFormData.age || !organFormData.weight || !organFormData.district || !organFormData.place) {
            alert("Please fill all mandatory fields.");
            return;
        }
        if (!validateName(organFormData.fullName)) {
            alert(NAME_ERROR_MESSAGE);
            return;
        }
        if (!validatePhone(organFormData.phone)) {
            alert(PHONE_ERROR_MESSAGE);
            return;
        }
        if (organFormData.organs.length === 0) {
            alert("Please select at least one organ.");
            return;
        }

        const payload = new FormData();
        Object.keys(organFormData).forEach(key => {
            if (organFormData[key] !== null) {
                if (key === 'organs') {
                    payload.append(key, JSON.stringify(organFormData[key]));
                } else {
                    payload.append(key, organFormData[key]);
                }
            }
        });

        try {
            const res = await api.post('/hospital/inventory/organs/add', payload, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            if (res.success) {
                alert("Organ added successfully!");
                setShowOrganWizard(false);
                setOrganFormData({
                    donationType: 'Organ', fullName: '', phone: '', address: '', district: '', place: '', bloodGroup: '',
                    age: '', weight: '', idProof: null, organs: []
                });
                fetchAll();
            }
        } catch (err) {
            alert(err.response?.data?.message || "Submission failed. Please check inputs.");
        }
    };

    const handleDeleteOrgan = async (id) => {
        if (!window.confirm("Are you sure you want to delete this added organ?")) return;
        try {
            const res = await api.delete('/hospital/inventory/organs/' + id);
            if (res.success) {
                alert("Organ deleted!");
                fetchAll();
            }
        } catch (err) {
            alert("Failed to delete organ.");
        }
    };

    const renderOrganBank = () => {
        if (showOrganWizard) {
            if (showEligibilityInfo) {
                return (
                    <div className="section-content animate-fade-in">
                        <button className="secondary-btn mb-4" onClick={() => setShowEligibilityInfo(false)}>← Back to Organ Pledge Wizard</button>
                        <div className="card eligibility-info-card">
                            <h1>🫁 Organ Donation Eligibility Rules</h1>
                            <p className="text-gray-500 mb-6">Understanding who can pledge organs helps ensure a smooth donation process and saves more lives.</p>
                            <div className="grid-2 mt-4">
                                <div className="info-group">
                                    <h3 className="text-green-600">✅ You Are Eligible If:</h3>
                                    <ul>
                                        <li>You are between 18 and 65 years of age.</li>
                                        <li>You are in overall good health with no active serious illness.</li>
                                        <li>You have the legal capacity (mental competence) to give informed consent.</li>
                                        <li>You are free from uncontrolled infections or active cancer.</li>
                                        <li>You have informed your family and next of kin about your wish to donate.</li>
                                        <li>Minors (under 18) may pledge with consent of a legal guardian.</li>
                                    </ul>
                                </div>
                                <div className="info-group">
                                    <h3 className="text-red-600">❌ You May Not Be Eligible If:</h3>
                                    <ul>
                                        <li>You have HIV/AIDS, active Hepatitis B or C.</li>
                                        <li>You have an active, spreading cancer (some localized cancers may be acceptable).</li>
                                        <li>You have severe systemic infection or sepsis at the time of donation.</li>
                                        <li>You have certain untreated mental health disorders.</li>
                                        <li>You are on chronic dialysis (kidneys may still be evaluated on a case-by-case basis).</li>
                                    </ul>
                                </div>
                            </div>
                            <div className="grid-2 mt-6 gap-4">
                                <div className="p-4 bg-purple-50 rounded-xl border border-purple-100">
                                    <h4 className="text-purple-800 mb-2">🫁 Lungs</h4>
                                    <p className="text-sm text-gray-600">Non-smoker or minimal smoking history. No active lung disease.</p>
                                </div>
                                <div className="p-4 bg-blue-50 rounded-xl border border-blue-100">
                                    <h4 className="text-blue-800 mb-2">❤️ Heart</h4>
                                    <p className="text-sm text-gray-600">No history of heart attack, cardiac arrest, or severe coronary disease.</p>
                                </div>
                                <div className="p-4 bg-amber-50 rounded-xl border border-amber-100">
                                    <h4 className="text-amber-800 mb-2">🫁 Kidney</h4>
                                    <p className="text-sm text-gray-600">Normal kidney function test. No chronic kidney disease.</p>
                                </div>
                                <div className="p-4 bg-green-50 rounded-xl border border-green-100">
                                    <h4 className="text-green-800 mb-2">🟢 Liver</h4>
                                    <p className="text-sm text-gray-600">No active liver disease. Minimal alcohol use. Normal liver function.</p>
                                </div>
                            </div>
                            <div className="mt-8 p-4 bg-blue-50 rounded-lg border border-blue-100">
                                <p className="text-sm font-medium text-blue-800">📋 Note: Final medical suitability is determined by the transplant team at the time of donation. Pledging does not guarantee organ use - it registers your intent and consent.</p>
                            </div>
                        </div>
                    </div>
                );
            }
            return (
                <div className="section-content animate-fade-in">
                    <button className="secondary-btn mb-4" onClick={() => setShowOrganWizard(false)}>← Back to Organ Bank</button>
                    <div className="card wizard-card">
                        <div className="step-content">
                            <h2>Add Organ Details</h2>

                            {/* Organ Selection */}
                            <div className="form-group">
                                <label style={{ fontWeight: '700', fontSize: '15px', color: '#1e293b' }}>🫁 Organs Available *</label>
                                <p className="text-sm text-gray-500 mb-3">Select all available organs.</p>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                                        {[
                                            { label: '❤️ Heart', value: 'Heart' },
                                            { label: '🫁 Kidney', value: 'Kidney' },
                                            { label: '🟢 Liver', value: 'Liver' },
                                            { label: '🫁 Lungs', value: 'Lungs' },
                                            { label: '🔵 Pancreas', value: 'Pancreas' },
                                            { label: '👁️ Cornea', value: 'Cornea' },
                                            { label: '🦴 Bone Marrow', value: 'Bone Marrow' },
                                            { label: '🫁 Small Intestine', value: 'Small Intestine' },
                                            { label: '🧪 Skin Tissue', value: 'Skin Tissue' },
                                        ].map(organ => {
                                            const selected = organFormData.organs.includes(organ.value);
                                            return (
                                                <button
                                                    key={organ.value}
                                                    type="button"
                                                    onClick={() => handleOrganToggle(organ.value)}
                                                    style={{
                                                        padding: '10px 18px',
                                                        borderRadius: '50px',
                                                        fontWeight: '600',
                                                        fontSize: '13px',
                                                        border: selected ? '2px solid #6d28d9' : '2px solid #e5e7eb',
                                                        background: selected ? 'linear-gradient(135deg, #7c3aed, #6d28d9)' : '#f9fafb',
                                                        color: selected ? '#fff' : '#374151',
                                                        cursor: 'pointer',
                                                        transition: 'all 0.2s ease',
                                                        transform: selected ? 'scale(1.05)' : 'scale(1)',
                                                        boxShadow: selected ? '0 4px 12px rgba(109,40,217,0.3)' : 'none'
                                                    }}
                                                >
                                                    {selected ? '✓ ' : ''}{organ.label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                    {organFormData.organs.length > 0 && (
                                        <div className="mt-3 p-3 rounded-xl" style={{ background: 'linear-gradient(135deg, #f3e8ff, #ede9fe)', border: '1px solid #c4b5fd' }}>
                                            <p className="text-sm font-semibold m-0" style={{ color: '#5b21b6' }}>Selected: {organFormData.organs.join(', ')}</p>
                                        </div>
                                    )}
                                </div>

                                {/* Personal Details */}
                                <div className="grid-2">
                                    <div className="form-group">
                                        <label>Full Name *</label>
                                        <input type="text" name="fullName" className={`form-control ${realTimeErrors.fullName ? 'border-red-500' : ''}`} value={organFormData.fullName} onChange={handleOrganInputChange} />
                                        {realTimeErrors.fullName && <p style={{ color: 'red', fontSize: '0.75rem', marginTop: 4 }}>{realTimeErrors.fullName}</p>}
                                    </div>
                                    <div className="form-group">
                                        <label>Phone Number *</label>
                                        <input type="tel" name="phone" className={`form-control ${realTimeErrors.phone ? 'border-red-500' : ''}`} value={organFormData.phone} onChange={handleOrganInputChange} />
                                        {realTimeErrors.phone && <p style={{ color: 'red', fontSize: '0.75rem', marginTop: 4 }}>{realTimeErrors.phone}</p>}
                                    </div>
                                </div>
                                <div className="form-group">
                                    <label>Address *</label>
                                    <textarea name="address" className="form-control" value={organFormData.address} onChange={handleOrganInputChange}></textarea>
                                </div>
                                <div className="grid-2">
                                    <div className="form-group">
                                        <label>District *</label>
                                        <select name="district" className="form-control" value={organFormData.district} onChange={handleOrganInputChange}>
                                            <option value="">Select District</option>
                                            {KERALA_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
                                        </select>
                                    </div>
                                    <div className="form-group">
                                        <label>Place *</label>
                                        <input type="text" name="place" className="form-control" value={organFormData.place} onChange={handleOrganInputChange} placeholder="City/Town" />
                                    </div>
                                </div>



                                {/* Blood Group, Age, Weight */}
                                <div className="grid-2">
                                    <div className="form-group">
                                        <label>Blood Group *</label>
                                        <select name="bloodGroup" className="form-control" value={organFormData.bloodGroup} onChange={handleOrganInputChange}>
                                            <option value="">Select Group</option>
                                            {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map(bg => <option key={bg} value={bg}>{bg}</option>)}
                                        </select>
                                    </div>
                                    <div className="form-group">
                                        <label>Age (18-65) *</label>
                                        <input type="number" name="age" className="form-control" value={organFormData.age} onChange={handleOrganInputChange} />
                                    </div>
                                </div>
                                <div className="form-group">
                                    <label>Weight (kg) *</label>
                                    <input type="number" name="weight" className="form-control" value={organFormData.weight} onChange={handleOrganInputChange} />
                                </div>

                                <div className="form-group">
                                    <label>ID Proof (Image/PDF) *</label>
                                    <input type="file" name="idProof" className="form-control" onChange={handleOrganInputChange} accept="image/*,.pdf" />
                                </div>
                                <div className="form-actions mt-6">
                                    <div />
                                    <button className="primary-btn" onClick={handleOrganSubmit} style={{ padding: '12px 32px' }}>
                                        <CheckCircle2 size={18} style={{ marginRight: '8px', display: 'inline' }} /> Add Organ Complete
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            }

        const handleOrganRequestStatus = async (reqId, status) => {
            try {
                const res = await api.put(`/hospital/organ-requests/${reqId}/status`, { status });
                if (res.success) { alert(res.message); fetchAll(); }
            } catch { alert('Failed to update request status.'); }
        };

        return (
            <div className="hosp-fade-in">
                {/* Header */}
                <div className="hosp-section-header">
                    <h2 className="hosp-section-title"><Heart size={20} style={{ color: '#ec4899' }} /> Organ Bank</h2>
                    <button className="hosp-btn-primary" style={{ maxWidth: 160 }} onClick={() => setShowOrganWizard(true)}>
                        <Plus size={16} style={{ display: 'inline', marginRight: 6 }} />Add Organ
                    </button>
                </div>

                {/* Sub-tabs */}
                <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
                    {[['inventory', '🫁 Inventory'], ['requests', `📩 Incoming Requests ${organRequests.filter(r => r.status === 'Pending').length > 0 ? `(${organRequests.filter(r => r.status === 'Pending').length})` : ''}`]].map(([key, label]) => (
                        <button key={key} onClick={() => setOrganBankTab(key)} style={{
                            padding: '8px 20px', borderRadius: 8, fontWeight: 600, fontSize: 14, cursor: 'pointer', border: 'none',
                            background: organBankTab === key ? 'linear-gradient(135deg, #ec4899, #be185d)' : '#f1f5f9',
                            color: organBankTab === key ? '#fff' : '#475569'
                        }}>{label}</button>
                    ))}
                </div>

                {/* INVENTORY TAB */}
                {organBankTab === 'inventory' && (
                    <div className="hosp-card">
                        <div className="hosp-card-title">Added Organs for Donation</div>
                        <div className="hosp-table-wrap">
                            <table className="hosp-table">
                                <thead>
                                    <tr>
                                        <th>Donor Name</th>
                                        <th>Blood Group</th>
                                        <th>Organs</th>
                                        <th>District</th>
                                        <th>Added On</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {organsList.length === 0 ? (
                                        <tr><td colSpan="6" style={{ textAlign: 'center', padding: 40, color: '#94a3b8' }}>No organ pledges added yet.</td></tr>
                                    ) : organsList.map(o => (
                                        <tr key={o._id}>
                                            <td>{o.fullName}</td>
                                            <td><div className="hosp-blood-badge">{o.bloodGroup}</div></td>
                                            <td>{(o.organs || []).join(', ')}</td>
                                            <td>{o.district}</td>
                                            <td style={{ fontSize: '0.8rem', color: '#64748b' }}>{new Date(o.created_at).toLocaleDateString()}</td>
                                            <td>
                                                <button className="hosp-btn-cancel" style={{ padding: '4px 10px', fontSize: '12px' }} onClick={() => handleDeleteOrgan(o._id)}>Delete</button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* REQUESTS TAB */}
                {organBankTab === 'requests' && (
                    <div>
                        {organRequests.length === 0 ? (
                            <div className="hosp-card" style={{ textAlign: 'center', padding: 48 }}>
                                <p style={{ color: '#94a3b8', fontSize: '1rem' }}>No organ requests received yet.</p>
                            </div>
                        ) : organRequests.map(req => (
                            <div key={req._id} className="hosp-card" style={{ marginBottom: 20, borderLeft: `5px solid ${req.status === 'Pending' ? '#f59e0b' : req.status === 'Accepted' ? '#10b981' : '#ef4444'}` }}>
                                {/* Status badge + requested organ */}
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
                                    <div>
                                        <h3 style={{ margin: 0, color: '#1e293b' }}>🫁 {(req.organs_requested || []).join(', ') || '-'}</h3>
                                        <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 13 }}>Organ donor: <strong>{req.organ_donor_name}</strong> · Blood: <strong>{req.organ_blood_group}</strong></p>
                                        <p style={{ margin: '2px 0 0', color: '#94a3b8', fontSize: 12 }}>Received: {req.created_at ? new Date(req.created_at).toLocaleString() : '-'}</p>
                                    </div>
                                    <span style={{
                                        padding: '4px 14px', borderRadius: 50, fontWeight: 700, fontSize: 13,
                                        background: req.status === 'Pending' ? '#fef3c7' : req.status === 'Accepted' ? '#d1fae5' : '#fee2e2',
                                        color: req.status === 'Pending' ? '#b45309' : req.status === 'Accepted' ? '#065f46' : '#b91c1c'
                                    }}>{req.status}</span>
                                </div>

                                {/* Requester Details */}
                                <div style={{ background: '#f8fafc', borderRadius: 12, padding: 16, marginBottom: 16 }}>
                                    <p style={{ margin: '0 0 12px', fontWeight: 700, color: '#334155', fontSize: 13, textTransform: 'uppercase', letterSpacing: '0.05em' }}>👤 Requester Details</p>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 10 }}>
                                        {[
                                            { label: 'Full Name', value: req.requester_name },
                                            { label: 'Phone', value: req.requester_phone },
                                            { label: 'Email', value: req.requester_email },
                                            { label: 'Blood Group', value: req.requester_blood_group },
                                            { label: 'District', value: req.requester_district },
                                            { label: 'Address', value: req.requester_address },
                                        ].map(item => (
                                            <div key={item.label} style={{ background: '#fff', borderRadius: 8, padding: '8px 12px', border: '1px solid #e2e8f0' }}>
                                                <p style={{ margin: 0, fontSize: 10, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>{item.label}</p>
                                                <p style={{ margin: '3px 0 0', fontSize: 13, fontWeight: 600, color: '#1e293b' }}>{item.value || '-'}</p>
                                            </div>
                                        ))}
                                    </div>
                                    {req.requester_id_proof && (
                                        <div style={{ margin: '12px 0 0', display: 'flex', alignItems: 'center', gap: 10 }}>
                                            <span style={{ fontSize: 13, color: '#64748b', fontWeight: 600 }}>🆔 ID Proof:</span>
                                            <button 
                                                onClick={() => setViewerModal({ show: true, path: req.requester_id_proof, title: "Requester ID Proof" })} 
                                                style={{ background: '#eff6ff', color: '#2563eb', border: '1px solid #bfdbfe', borderRadius: 6, padding: '4px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5 }}
                                            >
                                                <Eye size={14} /> View Document
                                            </button>
                                        </div>
                                    )}
                                </div>

                                {/* Actions */}
                                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                                    {req.status === 'Pending' && (
                                        <>
                                            <button className="hosp-btn-primary" style={{ padding: '8px 20px', fontSize: 13 }} onClick={() => handleOrganRequestStatus(req._id, 'Accepted')}>
                                                ✅ Accept
                                            </button>
                                            <button className="hosp-btn-cancel" style={{ padding: '8px 20px', fontSize: 13 }} onClick={() => handleOrganRequestStatus(req._id, 'Rejected')}>
                                                ❌ Reject
                                            </button>
                                        </>
                                    )}
                                    {req.status === 'Accepted' && (
                                        <button
                                            style={{
                                                padding: '9px 22px', borderRadius: 8, border: 'none', cursor: 'pointer',
                                                fontWeight: 700, fontSize: 13,
                                                background: 'linear-gradient(135deg, #10b981, #059669)',
                                                color: '#fff', display: 'flex', alignItems: 'center', gap: 8
                                            }}
                                            onClick={async () => {
                                                if (!window.confirm('Mark this donation as Completed? This will save it permanently to Organ History.')) return;
                                                try {
                                                    const res = await api.put(`/hospital/organ-requests/${req._id}/complete`, {});
                                                    alert(res.message || 'Donation completed!');
                                                    fetchAll();
                                                } catch (err) {
                                                    alert(err?.response?.data?.message || 'Failed to complete donation.');
                                                }
                                            }}
                                        >
                                            ✅ Mark as Completed
                                        </button>
                                    )}
                                    <button
                                        className="hosp-btn-cancel"
                                        style={{ padding: '8px 20px', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8, width: 'fit-content' }}
                                        onClick={() => {
                                            const isActive = ['Pending', 'Accepted'].includes(req.status);
                                            if (isActive && !window.confirm(`THIS REQUEST IS STILL ${req.status.toUpperCase()}. Are you sure you want to delete it?`)) return;
                                            handleAction(`/hospital/organ-requests/${req._id}`, {}, 'DELETE');
                                        }}
                                    >
                                        <Trash2 size={16} /> Delete Record
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        );
    };

    // -- ORGAN HISTORY -----------------------------------------------------------
    const renderOrganHistory = () => (
        <div className="hosp-fade-in">
            <div className="hosp-section-header" style={{ marginBottom: 20 }}>
                <h2 className="hosp-section-title"><History size={20} style={{ color: '#10b981' }} /> Organ Donation History</h2>
                <button className="hosp-refresh-btn" onClick={fetchAll}><RefreshCcw size={14} /> Refresh</button>
            </div>

            {organHistory.length === 0 ? (
                <div className="hosp-card" style={{ textAlign: 'center', padding: 60 }}>
                    <History size={48} style={{ color: '#e2e8f0', marginBottom: 12 }} />
                    <h3 style={{ color: '#94a3b8' }}>No Completed Donations Yet</h3>
                    <p style={{ color: '#cbd5e1', fontSize: 14 }}>Completed organ donations will appear here.</p>
                </div>
            ) : organHistory.map(h => (
                <div key={h._id} className="hosp-card" style={{ marginBottom: 20, borderLeft: '5px solid #10b981' }}>
                    {/* Header row */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
                        <div>
                            <h3 style={{ margin: 0, color: '#065f46' }}>✅ {(h.organs_donated || []).join(', ') || '-'}</h3>
                            <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 13 }}>Donor: <strong>{h.organ_donor_name}</strong> · Blood Group: <strong>{h.organ_blood_group}</strong></p>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                            <span style={{ display: 'block', background: '#d1fae5', color: '#065f46', borderRadius: 50, padding: '4px 14px', fontWeight: 700, fontSize: 13, marginBottom: 4 }}>Completed</span>
                            <span style={{ fontSize: 12, color: '#94a3b8' }}>📅 {h.completed_at ? new Date(h.completed_at).toLocaleString() : '-'}</span>
                        </div>
                    </div>

                    {/* Two-column info grid */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                        {/* Recipient Details */}
                        <div style={{ background: '#f0fdf4', borderRadius: 12, padding: 16, border: '1px solid #bbf7d0' }}>
                            <p style={{ margin: '0 0 10px', fontWeight: 700, color: '#166534', fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.05em' }}>👤 Recipient Details</p>
                            {[
                                { label: 'Name', value: h.recipient_name },
                                { label: 'Phone', value: h.recipient_phone },
                                { label: 'Email', value: h.recipient_email },
                                { label: 'Blood Group', value: h.recipient_blood_group },
                                { label: 'District', value: h.recipient_district },
                                { label: 'Address', value: h.recipient_address },
                            ].map(item => (
                                <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #dcfce7', paddingBottom: 5, marginBottom: 5 }}>
                                    <span style={{ fontSize: 12, color: '#4ade80', fontWeight: 600 }}>{item.label}</span>
                                    <span style={{ fontSize: 13, color: '#14532d', fontWeight: 600, textAlign: 'right', maxWidth: '60%' }}>{item.value || '-'}</span>
                                </div>
                            ))}
                            {h.recipient_id_proof && (
                                <p style={{ margin: '8px 0 0', fontSize: 12 }}>🆔 <a href={`http://localhost:5000/${h.recipient_id_proof}`} target="_blank" rel="noreferrer" style={{ color: '#2563eb', fontWeight: 600 }}>View ID Proof</a></p>
                            )}
                        </div>

                        {/* Timeline */}
                        <div style={{ background: '#fafafa', borderRadius: 12, padding: 16, border: '1px solid #e2e8f0' }}>
                            <p style={{ margin: '0 0 10px', fontWeight: 700, color: '#334155', fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.05em' }}>📝 Donation Timeline</p>
                            {[
                                { label: '📝 Request Date', value: h.requested_at ? new Date(h.requested_at).toLocaleString() : '-' },
                                { label: '✅ Completed Date', value: h.completed_at ? new Date(h.completed_at).toLocaleString() : '-' },
                                { label: 'Hospital', value: h.hospital_name },
                            ].map(item => (
                                <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: 6, marginBottom: 6 }}>
                                    <span style={{ fontSize: 12, color: '#94a3b8', fontWeight: 600 }}>{item.label}</span>
                                    <span style={{ fontSize: 12, color: '#1e293b', fontWeight: 600, textAlign: 'right', maxWidth: '60%' }}>{item.value || '-'}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );

    // -- BLOOD REQUESTS & HISTORY ------------------------------------------------
    const renderBloodRequests = () => {
        const handleStatus = async (id, status) => {
            try {
                const res = await api.put(`/hospital/blood-requests/${id}/status`, { status });
                if (res.success) { alert(res.message); fetchAll(); }
            } catch { alert('Failed to update status.'); }
        };

        const handleComplete = async (id) => {
            if (!window.confirm('Mark this blood donation as Completed?')) return;
            try {
                const res = await api.put(`/hospital/blood-requests/${id}/complete`, {});
                if (res.success) { alert(res.message); fetchAll(); }
            } catch (err) { alert(err?.response?.data?.message || 'Failed to complete'); }
        };

        return (
            <div className="hosp-fade-in">
                <div className="hosp-section-header">
                    <h2 className="hosp-section-title"><Heart size={20} style={{ color: '#ef4444' }} /> Blood Requests</h2>
                    <button className="hosp-refresh-btn" onClick={fetchAll}><RefreshCcw size={14} /> Refresh</button>
                </div>
                {bloodRequests.length === 0 ? (
                    <div className="hosp-card" style={{ textAlign: 'center', padding: 48 }}>
                        <p style={{ color: '#94a3b8', fontSize: '1rem' }}>No blood requests received yet.</p>
                    </div>
                ) : bloodRequests.map(req => (
                    <div key={req._id} className="hosp-card" style={{ marginBottom: 20, borderLeft: `5px solid ${req.status === 'Pending' ? '#f59e0b' : req.status === 'Accepted' ? '#10b981' : '#ef4444'}` }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
                            <div>
                                <h3 style={{ margin: 0, color: '#1e293b' }}>🩸 {req.blood_group} ({req.units || 1} Units)</h3>
                                <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 13 }}>Requested by: <strong>{req.requester_name}</strong> · District: <strong>{req.district}</strong></p>
                            </div>
                            <span style={{
                                padding: '4px 14px', borderRadius: 50, fontWeight: 700, fontSize: 13,
                                background: req.status === 'Pending' ? '#fef3c7' : req.status === 'Accepted' ? '#d1fae5' : req.status === 'Completed' ? '#dbeafe' : '#fee2e2',
                                color: req.status === 'Pending' ? '#b45309' : req.status === 'Accepted' ? '#065f46' : req.status === 'Completed' ? '#1e40af' : '#b91c1c'
                            }}>{req.status}</span>
                        </div>

                        <div style={{ background: '#f8fafc', borderRadius: 12, padding: 16, marginBottom: 16 }}>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 10 }}>
                                {[
                                    { label: 'Patient Name', value: req.patient_name || req.requester_name },
                                    { label: 'Requested By', value: req.requester_name },
                                    { label: 'Phone', value: req.phone },
                                    { label: 'Urgency', value: req.urgency },
                                    { label: 'District', value: req.district },
                                    { label: 'Place', value: req.place },
                                    { label: 'Address', value: req.address },
                                ].map(item => (
                                    <div key={item.label} style={{ background: '#fff', borderRadius: 8, padding: '8px 12px', border: '1px solid #e2e8f0' }}>
                                        <p style={{ margin: 0, fontSize: 10, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>{item.label}</p>
                                        <p style={{ margin: '3px 0 0', fontSize: 13, fontWeight: 600, color: '#1e293b' }}>{item.value || '-'}</p>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                            {req.status === 'Pending' && (
                                <>
                                    <button className="hosp-btn-primary" style={{ padding: '8px 20px', fontSize: 13 }} onClick={() => handleStatus(req._id, 'Accepted')}>✅ Accept</button>
                                    <button className="hosp-btn-cancel" style={{ padding: '8px 20px', fontSize: 13 }} onClick={() => handleStatus(req._id, 'Rejected')}>❌ Reject</button>
                                </>
                            )}
                            {req.status === 'Accepted' && (
                                <>
                                    <button 
                                        className="hosp-btn-primary" 
                                        style={{ background: 'linear-gradient(135deg, #10b981, #059669)', border: 'none', display: 'flex', alignItems: 'center', gap: 8 }} 
                                        onClick={() => handleComplete(req._id)}
                                    >
                                        ✅ Mark as Completed
                                    </button>
                                    <button 
                                        className="hosp-btn-primary" 
                                        style={{ background: '#3b82f6', border: 'none', display: 'flex', alignItems: 'center', gap: 8 }} 
                                        onClick={() => setChatRequestId(req._id)}
                                    >
                                        💬 Chat
                                    </button>
                                </>
                            )}
                            <button
                                className="hosp-btn-cancel"
                                style={{ padding: '8px 20px', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8, width: 'fit-content' }}
                                onClick={() => {
                                    const isActive = ['Pending', 'Accepted', 'Allocated'].includes(req.status);
                                    if (isActive && !window.confirm(`THIS REQUEST IS STILL ${req.status.toUpperCase()}. Are you sure you want to delete it? Any allocated blood will be returned to inventory.`)) return;
                                    handleAction(`/hospital/blood-requests/${req._id}`, {}, 'DELETE');
                                }}
                            >
                                <Trash2 size={16} /> Delete Record
                            </button>
                        </div>
                    </div>
                ))}
                {chatRequestId && <BloodRequestChatPanel requestId={chatRequestId} onClose={() => setChatRequestId(null)} />}
            </div>
        );
    };

    const renderBloodHistory = () => (
        <div className="hosp-fade-in">
            <div className="hosp-section-header">
                <h2 className="hosp-section-title"><History size={20} style={{ color: '#10b981' }} /> Blood Donation History</h2>
                <button className="hosp-refresh-btn" onClick={fetchAll}><RefreshCcw size={14} /> Refresh</button>
            </div>
            {hospBloodHistory.length === 0 ? (
                <div className="hosp-card" style={{ textAlign: 'center', padding: 60 }}>
                    <p style={{ color: '#94a3b8' }}>No Completed Blood Donations Yet</p>
                </div>
            ) : hospBloodHistory.map(h => (
                <div key={h._id} className="hosp-card" style={{ marginBottom: 20, borderLeft: '5px solid #10b981' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
                        <div>
                            <h3 style={{ margin: 0, color: '#065f46' }}>✅ {h.blood_group} Blood Donation</h3>
                            <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 13 }}>Recipient: <strong>{h.requester_name}</strong> - District: <strong>{h.district}</strong></p>
                            <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 12 }}>Phone: <strong>{h.requester_phone}</strong></p>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                            <span style={{ display: 'block', background: '#d1fae5', color: '#065f46', borderRadius: 50, padding: '4px 14px', fontWeight: 700, fontSize: 13, marginBottom: 4 }}>Completed</span>
                            <span style={{ fontSize: 12, color: '#94a3b8' }}>📅 {h.completed_at ? new Date(h.completed_at).toLocaleString() : '-'}</span>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );

    // -- ADD CAMP SECTION --------------------------------------------------------
    const renderAddCamp = () => {
        const handleAddCamp = async (e) => {
            e.preventDefault();
            await handleAction('/hospital/camps/add', campDate);
            setCampDate({ start_date: '', end_date: '' });
        };

        const handleDeleteCamp = async (id) => {
            if (!window.confirm('Are you sure you want to delete this camp?')) return;
            await handleAction(`/hospital/camps/${id}`, {}, 'DELETE');
        };

        return (
            <div className="hosp-fade-in">
                <div className="hosp-section-header">
                    <h2 className="hosp-section-title"><Calendar size={20} style={{ color: '#ef4444' }} /> Schedule Blood Donation Camp</h2>
                </div>

                <div className="hosp-two-col">
                    {/* Add Camp Form */}
                    <div className="hosp-card">
                        <div className="hosp-card-title">Schedule New Camp</div>
                        <form onSubmit={handleAddCamp}>
                            <div className="hosp-form-group">
                                <label>Start Date</label>
                                <input
                                    type="date"
                                    required
                                    value={campDate.start_date}
                                    onChange={e => setCampDate({ ...campDate, start_date: e.target.value })}
                                />
                            </div>
                            <div className="hosp-form-group">
                                <label>End Date</label>
                                <input
                                    type="date"
                                    required
                                    value={campDate.end_date}
                                    onChange={e => setCampDate({ ...campDate, end_date: e.target.value })}
                                />
                            </div>
                            <button type="submit" className="hosp-btn-primary" style={{ marginTop: 10 }}>
                                <Plus size={16} style={{ display: 'inline', marginRight: 6 }} /> Schedule Camp
                            </button>
                        </form>
                    </div>

                    {/* Scheduled Camps List */}
                    <div className="hosp-card">
                        <div className="hosp-card-title">My Scheduled Camps</div>
                        <div className="hosp-log-list" style={{ maxHeight: 400 }}>
                            {myCamps.length === 0 ? (
                                <div className="hosp-empty" style={{ padding: '30px 0' }}>
                                    <p>No camps scheduled yet.</p>
                                </div>
                            ) : myCamps.map((camp) => (
                                <div key={camp._id} className="hosp-log-item" style={{ borderLeft: '3px solid #ef4444' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                                        <div>
                                            <div className="hosp-log-action" style={{ color: '#1e293b', fontWeight: 700 }}>
                                                {new Date(camp.start_date).toLocaleDateString()} - {new Date(camp.end_date).toLocaleDateString()}
                                            </div>
                                            <div className="hosp-log-detail">Total Duration: {Math.ceil((new Date(camp.end_date) - new Date(camp.start_date)) / (1000 * 60 * 60 * 24)) + 1} Days</div>
                                        </div>
                                        <button
                                            onClick={() => handleDeleteCamp(camp._id)}
                                            style={{
                                                background: '#fee2e2', color: '#ef4444', border: 'none',
                                                padding: '8px', borderRadius: '8px', cursor: 'pointer',
                                                transition: 'all .2s'
                                            }}
                                            title="Delete Camp"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    // -- SECTION ROUTER ---------------------------------------------------------
    const renderActiveSection = () => {
        switch (activeSection) {
            case 'Overview': return renderOverview();
            case 'Blood Bank': return renderBloodBank();
            case 'Blood Requests': return renderBloodRequests();
            case 'Blood History': return renderBloodHistory();
            case 'Organ Bank': return renderOrganBank();
            case 'Organ History': return renderOrganHistory();
            case 'Users': return renderUsers();
            case 'Add Camp': return renderAddCamp();
            case 'Profile': return renderProfile();
            case 'Settings': return renderSettings();
            default: return renderOverview();
        }
    };

    // -- DASHBOARD SHELL --------------------------------------------------------
    const renderDashboard = () => {
        if (loading) return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
                <div style={{ textAlign: 'center' }}>
                    <div className="loading-spinner" style={{ margin: '0 auto 16px' }} />
                    <p style={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase', fontSize: '0.78rem', letterSpacing: '0.1em' }}>
                        Syncing Medical Network...
                    </p>
                </div>
            </div>
        );

        const currentNav = navItems.find(n => n.id === activeSection);

        return (
            <div className="volunteer-layout" id="dashboard">
                {renderSidebar()}
                <main className="volunteer-main-content">
                    {/* Top bar */}
                    <div className="hosp-topbar">
                        <div>
                            <h1 className="hosp-topbar-title">{currentNav?.label || 'Dashboard'}</h1>
                            <p className="hosp-topbar-sub">Hospital & Blood Bank Console · {user?.district || ''}</p>
                        </div>
                        <button className="hosp-refresh-btn" onClick={fetchAll}>
                            <RefreshCcw size={14} /> Sync Data
                        </button>
                    </div>

                    {renderActiveSection()}
                </main>
            </div>
        );
    };

    const showDashboard = location.hash === '#dashboard';

    return (
        <div className={`volunteer-dashboard-container hospital-dashboard-container ${showDashboard ? 'dashboard-mode' : 'landing-mode'}`}>
            <Header />
            {showDashboard ? (
                renderDashboard()
            ) : (
                <>
                    <HeroSlider />
                    <AboutSection />
                    <HospitalServicesSection />
                    <ContentSection />
                    <ContactSection />
                </>
            )}
            {!showDashboard && <Footer />}
            
            {/* Generic Document Viewer Modal */}
            {viewerModal.show && (
                <div onClick={() => setViewerModal({ ...viewerModal, show: false })} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
                    <div onClick={e => e.stopPropagation()} style={{ background: '#1e293b', borderRadius: 18, overflow: 'hidden', maxWidth: 680, width: '100%', boxShadow: '0 30px 80px rgba(0,0,0,0.6)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                            <span style={{ color: '#f1f5f9', fontWeight: 700, fontSize: '1rem' }}>{viewerModal.title}</span>
                            <button onClick={() => setViewerModal({ ...viewerModal, show: false })} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: '#fff', borderRadius: '50%', width: 32, height: 32, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <X size={18} />
                            </button>
                        </div>
                        <div style={{ padding: 20, display: 'flex', justifyContent: 'center', background: '#0f172a' }}>
                            {renderDocumentView(viewerModal.path, viewerModal.title)}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default HospitalDashboard;
