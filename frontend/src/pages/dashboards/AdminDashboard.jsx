import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Users, Heart, Activity, Ambulance, Building2, UserCircle,
    Droplets, MoreVertical, Search, Filter, Trash2, UserX,
    CheckCircle2, Download, History, LogOut, Settings, BarChart3,
    ArrowUpRight, AlertCircle, Maximize2, X, MapPin, Clock, Navigation, RefreshCcw
} from 'lucide-react';
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    AreaChart, Area
} from 'recharts';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import API_BASE_URL from '../../config/api';
import '../../styles/AdminDashboard.css';

const AdminDashboard = () => {
    const { logout } = useAuth();
    const navigate = useNavigate();
    const [view, setView] = useState('analytics'); // 'analytics', 'users', 'emergencies', 'settings', 'audit'
    const [selectedRole, setSelectedRole] = useState('All');
    const [statusFilter, setStatusFilter] = useState('All');
    const [bloodFilter, setBloodFilter] = useState('All');
    const [dateFilter, setDateFilter] = useState('');
    const [stats, setStats] = useState(null);
    const [directoryUsers, setDirectoryUsers] = useState([]);
    const [recentUsers, setRecentUsers] = useState([]);
    const [activeEmergencies, setActiveEmergencies] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [selectedUser, setSelectedUser] = useState(null);
    const [showProfile, setShowProfile] = useState(false);
    const [userHistory, setUserHistory] = useState([]);
    const [zoomImage, setZoomImage] = useState(null);
    const [adminProfile, setAdminProfile] = useState(null);
    const [systemError, setSystemError] = useState('');
    const [idToggleMap, setIdToggleMap] = useState({});
    const [trackingEmergency, setTrackingEmergency] = useState(null);

    const backendUrl = API_BASE_URL.replace('/api', '');

    useEffect(() => {
        fetchStats();
        fetchAdminProfile();
        fetchRecentUsers();

        const monitorInterval = setInterval(() => {
            if (view === 'emergencies') fetchActiveEmergencies();
        }, 5000);
        return () => clearInterval(monitorInterval);
    }, [view]);

    // Prevent background scroll when modal is open
    useEffect(() => {
        if (zoomImage || showProfile || selectedUser) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'unset';
        }
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, [zoomImage, showProfile, selectedUser]);

    useEffect(() => {
        if (view === 'users') {
            fetchUsers();
        }
    }, [view, selectedRole, search, statusFilter, bloodFilter, dateFilter]);

    const fetchStats = async () => {
        try {
            const res = await api.get('/admin/stats');
            if (res.success) {
                setStats(res.data);
                setSystemError('');
            }
        } catch (err) {
            setSystemError('Failed to synchronize with central database. Please check authorization.');
        } finally {
            setLoading(false);
        }
    };

    const fetchAdminProfile = async () => {
        try {
            const res = await api.get('/admin/profile');
            if (res.success) setAdminProfile(res.data);
        } catch (err) { }
    };

    const fetchRecentUsers = async () => {
        try {
            const res = await api.get('/admin/users?limit=5');
            if (res.success && Array.isArray(res.data)) setRecentUsers(res.data);
        } catch (err) { }
    };

    const fetchUsers = async () => {
        try {
            const params = new URLSearchParams();
            if (selectedRole !== 'All') params.append('role', selectedRole);
            if (statusFilter !== 'All') params.append('status', statusFilter.toLowerCase());
            if (bloodFilter !== 'All') params.append('blood_group', bloodFilter);
            if (dateFilter) params.append('last_login', dateFilter);
            if (search) params.append('search', search);

            const res = await api.get(`/admin/users?${params.toString()}`);
            if (res.success && Array.isArray(res.data)) {
                setDirectoryUsers(res.data);
            }
        } catch (err) {
            console.error("Users fetch failed");
        }
    };

    const fetchActiveEmergencies = async () => {
        try {
            const res = await api.get('/admin/emergencies/active');
            if (res.success) setActiveEmergencies(res.data);
        } catch (err) { }
    };

    const fetchAuditLogs = async () => {
        setLoading(true);
        try {
            const res = await api.get('/admin/logs');
            if (res.success) setUserHistory(res.data); // Reuse userHistory state for general logs
        } catch (err) { }
        finally { setLoading(false); }
    };


    const handleToggleStatus = async (userId, currentStatus) => {
        const newStatus = currentStatus === 'active' ? 'blocked' : 'active';
        try {
            const res = await api.patch(`/admin/users/${userId}/status`, { status: newStatus });
            if (res.success) fetchUsers();
        } catch (err) {
            alert("Failed to update status");
        }
    };

    const handleDeleteUser = async (userId) => {
        if (!window.confirm("Are you SURE? This action is permanent and cannot be undone.")) return;
        try {
            const res = await api.delete(`/admin/users/${userId}`);
            if (res.success) {
                fetchUsers();
                fetchStats();
            }
        } catch (err) {
            alert("Delete failed");
        }
    };

    const fetchHistory = async (user) => {
        setSelectedUser(user);
        try {
            const res = await api.get(`/admin/users/${user.id}/history`);
            if (res.success) setUserHistory(res.data);
        } catch (err) { }
    };

    const handleAssignAmbulance = async (emergencyId) => {
        const ambId = prompt("Enter Ambulance Unit ID to Override/Assign:");
        if (!ambId) return;
        try {
            const res = await api.post(`/admin/emergencies/${emergencyId}/assign`, { ambulance_id: ambId });
            if (res.success) alert("Ambulance assignment overridden.");
            fetchActiveEmergencies();
        } catch (err) {
            alert("Override failed");
        }
    };

    const handleExportCSV = () => {
        const fields = ['full_name', 'role', 'email', 'phone', 'district', 'status'];
        const csvRows = [fields.join(',')];

        directoryUsers.forEach(user => {
            const row = fields.map(field => {
                const val = user[field === 'full_name' ? 'full_name' : field] || '';
                return `"${val.toString().replace(/"/g, '""')}"`;
            });
            csvRows.push(row.join(','));
        });

        const blob = new Blob([csvRows.join('\n')], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `MediConnect_Users_${new Date().toLocaleDateString()}.csv`;
        a.click();
    };

    const handleExportPDF = () => {
        const doc = new jsPDF();
        doc.text("MediConnect User Directory", 14, 15);

        const tableData = directoryUsers.map((u, i) => [
            u.full_name,
            u.role,
            u.email,
            u.phone,
            `${u.district}, ${u.place}`,
            u.status.toUpperCase()
        ]);

        doc.autoTable({
            head: [['Name', 'Role', 'Email', 'Phone', 'Location', 'Status']],
            body: tableData,
            startY: 20
        });

        doc.save(`MediConnect_Users_${new Date().toLocaleDateString()}.pdf`);
    };

    const handleExportHistory = (userId) => {
        console.log(`Exporting history for user ${userId}...`);
        alert("Activity history export feature is coming soon!");
    };

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    if (loading) return <div className="admin-loader">Initializing system oversight...</div>;

    const renderAnalytics = () => (
        <div className="fade-in">
            <div className="stats-grid">
                <div className="stat-card">
                    <div className="label">Total Users</div>
                    <div className="value">{stats?.counts.total}</div>
                </div>
                <div className="stat-card">
                    <div className="label">Active Users</div>
                    <div className="value" style={{ color: '#2ecc71' }}>{stats?.counts.active}</div>
                </div>
                <div className="stat-card">
                    <div className="label">Blocked Users</div>
                    <div className="value" style={{ color: '#ef4444' }}>{stats?.counts.blocked}</div>
                </div>
                <div className="stat-card">
                    <div className="label">Available Ambulances</div>
                    <div className="value" style={{ color: '#0ea5e9' }}>{stats?.counts.available_ambulances}</div>
                </div>
                <div className="stat-card">
                    <div className="label">Active Hospitals</div>
                    <div className="value" style={{ color: '#8b5cf6' }}>{stats?.counts.active_hospitals}</div>
                </div>
                <div className="stat-card">
                    <div className="label">Open Emergencies</div>
                    <div className="value" style={{ color: '#f59e0b' }}>{stats?.counts.open_emergencies}</div>
                </div>
            </div>

            <div className="charts-grid">
                <div className="chart-card">
                    <div className="table-header">
                        <h3>Registration Trend</h3>
                        <BarChart3 size={20} className="text-muted" />
                    </div>
                    <div style={{ width: '100%', height: '300px', marginTop: '20px' }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={stats?.charts.registration}>
                                <defs>
                                    <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.1} />
                                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                                <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                                <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                                <Tooltip />
                                <Area type="monotone" dataKey="count" stroke="#3b82f6" strokeWidth={3} fillOpacity={1} fill="url(#colorCount)" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>

            <div className="data-card" style={{ marginTop: '40px' }}>
                <div className="table-header">
                    <h3>Recently Joined Users</h3>
                    <button className="nav-pill-btn" onClick={() => setView('users')} style={{ fontSize: '0.8rem', padding: '5px 15px' }}>View All</button>
                </div>
                <div className="table-container">
                    <table className="admin-table">
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>Role</th>
                                <th>Joined</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {recentUsers.map(u => (
                                <tr key={u.id}>
                                    <td>
                                        <div style={{ fontWeight: '700' }}>{u.full_name}</div>
                                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{u.email}</div>
                                    </td>
                                    <td><span className={`role-tag role-${u.role.toLowerCase().replace(/\s+/g, '')}`}>{u.role}</span></td>
                                    <td style={{ fontSize: '0.85rem' }}>{u.created_at ? new Date(u.created_at).toLocaleDateString() : 'System Seed'}</td>
                                    <td><span className={`status-badge ${u.status}`}>{u.status}</span></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );

    const renderUsers = () => (
        <div className="fade-in">
            <div className="data-card">
                <div className="table-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                        <h3>{selectedRole} Users</h3>
                        <div style={{ position: 'relative' }}>
                            <Search size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: '#94a3b8' }} />
                            <input
                                type="text"
                                className="admin-search"
                                placeholder="Search by name, email, phone..."
                                style={{ paddingLeft: '40px' }}
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                    </div>
                    <div className="topbar-right" style={{ gap: '10px' }}>
                        <select className="admin-search" style={{ width: '150px' }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                            <option value="All">All Status</option>
                            <option value="Active">Active</option>
                            <option value="Blocked">Blocked</option>
                        </select>
                        <select className="admin-search" style={{ width: '150px' }} value={bloodFilter} onChange={(e) => setBloodFilter(e.target.value)}>
                            <option value="All">All Blood</option>
                            {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map(bg => <option key={bg} value={bg}>{bg}</option>)}
                        </select>
                        <button className="nav-pill-btn" onClick={handleExportCSV} style={{ fontSize: '0.8rem', padding: '8px 15px' }}>
                            <Download size={14} style={{ marginRight: '5px' }} /> CSV
                        </button>
                        <button className="nav-pill-btn" onClick={handleExportPDF} style={{ fontSize: '0.8rem', padding: '8px 15px', background: '#e11d48' }}>
                            <Download size={14} style={{ marginRight: '5px' }} /> PDF
                        </button>
                    </div>
                </div>

                <div className="table-container" style={{ overflowX: 'auto' }}>
                    <table className="admin-table">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>Photo</th>
                                <th>Name & Role</th>
                                <th>Contact Info</th>
                                <th>Location</th>
                                <th>Status</th>
                                <th>ID Proof</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {directoryUsers.map((u, i) => (
                                <tr key={u.id}>
                                    <td>{i + 1}</td>
                                    <td>
                                        <img
                                            src={u.profile_photo ? `${backendUrl}/${u.profile_photo}` : '/assets/default_avatar.png'}
                                            className="photo-thumbnail"
                                            alt="P"
                                            onClick={() => setZoomImage({ url: `${backendUrl}/${u.profile_photo}`, type: 'profile' })}
                                        />
                                    </td>
                                    <td>
                                        <div style={{ fontWeight: '700' }}>{u.full_name}</div>
                                        <div><span className={`role-tag role-${u.role.toLowerCase().replace(/\s+/g, '')}`} style={{ fontSize: '0.65rem', padding: '2px 6px' }}>{u.role}</span></div>
                                        {u.blood_group && <span style={{ fontSize: '0.75rem', color: '#ef4444' }}>{u.blood_group} Group</span>}
                                    </td>
                                    <td>
                                        <div style={{ fontSize: '0.85rem' }}>{u.email}</div>
                                        <div style={{ fontSize: '0.85rem', color: '#64748b' }}>{u.phone}</div>
                                    </td>
                                    <td>
                                        <div style={{ fontSize: '0.85rem' }}>{u.district}</div>
                                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{u.place}</div>
                                    </td>
                                    <td>
                                        <span className={`status-badge ${u.status === 'blocked' ? 'disabled' : u.status === 'pending' ? 'pending' : 'active'}`}>
                                            {u.status === 'blocked' ? 'Blocked' : u.status === 'pending' ? 'Pending' : 'Active'}
                                        </span>
                                    </td>
                                    <td>
                                        {u.id_proof ? (
                                            <button className="action-btn" onClick={() => setZoomImage({ url: `${backendUrl}/${u.id_proof}`, type: 'id' })} title="View ID Document">
                                                <Maximize2 size={14} style={{ marginRight: '5px' }} /> View ID
                                            </button>
                                        ) : (
                                            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>No ID</span>
                                        )}
                                    </td>
                                    <td>
                                        <div style={{ display: 'flex', gap: '5px' }}>
                                            <button className="action-btn" onClick={() => fetchHistory(u)} title="View History">
                                                <History size={14} />
                                            </button>
                                            <button
                                                className="action-btn"
                                                onClick={() => handleToggleStatus(u.id, u.status)}
                                                title={u.status === 'active' ? 'Block User' : u.status === 'pending' ? 'Approve User' : 'Unblock User'}
                                                style={{
                                                    color: u.status === 'active' ? '#ef4444' : '#2ecc71',
                                                    borderColor: u.status === 'active' ? '#fecaca' : '#bcf0da',
                                                    background: u.status === 'pending' ? '#f0fdf4' : 'white'
                                                }}
                                            >
                                                {u.status === 'active' ? 'Block' : u.status === 'pending' ? 'Approve' : 'Unblock'}
                                            </button>
                                            <button className="action-btn btn-delete" onClick={() => handleDeleteUser(u.id)} title="Delete Forever">
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {directoryUsers.length === 0 && <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>No users found for these criteria.</div>}
                </div>
            </div>
        </div>
    );

    const renderEmergencies = () => (
        <div className="fade-in">
            <div className="flex justify-between items-center mb-6">
                <h3 className="flex items-center gap-2"><Activity className="text-red-500" /> Live Emergency Response System</h3>
                <div className="flex items-center gap-2 text-[10px] font-bold text-green-500 uppercase tracking-widest animate-pulse">
                    <div className="w-2 h-2 bg-green-500 rounded-full"></div> Live Monitoring Active
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {activeEmergencies.map(em => (
                    <div key={em._id} className={`card border-2 transition-all group ${em.type === 'SOS_ALERT' ? 'border-red-200 bg-red-50/30' : 'border-slate-100'
                        }`}>
                        <div className="flex justify-between items-start mb-4">
                            <div>
                                <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase ${em.type === 'SOS_ALERT' ? 'bg-red-600 text-white' : 'bg-slate-800 text-white'
                                    }`}>
                                    {em.type}
                                </span>
                                <div className="text-gray-400 text-[10px] mt-1 font-mono uppercase">ID: ...{em._id.slice(-6)}</div>
                            </div>
                            <span className="text-[10px] font-bold text-gray-400 flex items-center gap-1">
                                <Clock size={10} /> {new Date(em.created_at).toLocaleTimeString()}
                            </span>
                        </div>

                        <h4 className="text-xl font-black text-slate-800 m-0">{em.patient_name}</h4>
                        <div className="flex items-center gap-1.5 text-gray-500 text-xs mt-1">
                            <MapPin size={12} className="text-red-500" />
                            <span className="truncate">{em.location}</span>
                        </div>

                        <div className="stage-tracker mt-6 flex justify-between relative">
                            <div className="absolute top-1/2 left-0 w-full h-0.5 bg-slate-200 -translate-y-1/2 z-0"></div>
                            {['volunteer', 'ambulance', 'hospital', 'family'].map((s, idx) => {
                                const stagesOrder = ['volunteer', 'ambulance', 'hospital', 'family', 'auto_call', 'completed'];
                                const currentIdx = stagesOrder.indexOf(em.stage);
                                const itemIdx = stagesOrder.indexOf(s);
                                return (
                                    <div key={s} className={`relative z-10 w-4 h-4 rounded-full border-2 transition-all ${itemIdx <= currentIdx ? 'bg-red-500 border-red-500' : 'bg-white border-slate-300'
                                        }`} title={s}></div>
                                );
                            })}
                        </div>
                        <div className="flex justify-between text-[8px] font-black text-gray-400 uppercase mt-2 px-1">
                            <span>Vol</span><span>Amb</span><span>Hosp</span><span>Fam</span>
                        </div>

                        <div className="mt-6 pt-4 border-t border-slate-100 flex gap-2">
                            <button
                                className="flex-1 py-2 bg-slate-800 text-white rounded text-[10px] font-bold uppercase hover:bg-slate-900 transition-all"
                                onClick={() => setTrackingEmergency(em)}
                            >
                                Track Live
                            </button>
                            <button
                                className="px-3 py-2 bg-white border border-slate-200 text-slate-600 rounded text-[10px] font-bold uppercase hover:bg-slate-50"
                                onClick={() => handleAssignAmbulance(em._id)}
                            >
                                Override
                            </button>
                        </div>
                    </div>
                ))}
                {activeEmergencies.length === 0 && (
                    <div className="col-span-full py-20 text-center card border-dashed opacity-40">
                        <CheckCircle2 size={40} className="mx-auto mb-4 text-green-400" />
                        <h3 className="m-0">No active emergencies</h3>
                        <p className="text-sm mt-2">The system is in standby. All users are currently safe.</p>
                    </div>
                )}
            </div>
        </div>
    );

    const renderTrackingModal = () => {
        if (!trackingEmergency) return null;
        return (
            <div className="admin-modal" onClick={() => setTrackingEmergency(null)}>
                <div className="modal-content" onClick={e => e.stopPropagation()} style={{ width: '800px', maxWidth: '95vw' }}>
                    <div className="modal-header">
                        <div className="header-title">
                            <Activity size={20} className="text-red-500" />
                            <h3>Live Tracking: {trackingEmergency.patient_name}</h3>
                        </div>
                        <button className="modal-close-btn" onClick={() => setTrackingEmergency(null)}><X size={20} /></button>
                    </div>
                    <div className="modal-body">
                        <div className="grid md:grid-cols-3 gap-8">
                            <div className="md:col-span-2">
                                <div className="p-4 bg-slate-900 rounded-2xl h-[300px] flex items-center justify-center text-slate-500 gap-2 overflow-hidden relative">
                                    <div className="absolute top-4 right-4 bg-red-600 text-[10px] font-black px-2 py-1 rounded animate-pulse">LIVE CONNECT</div>
                                    <div className="text-center">
                                        <Navigation size={48} className="mx-auto mb-4 opacity-20" />
                                        <div className="font-mono text-xs">{trackingEmergency.location}</div>
                                        <div className="mt-2 text-[10px] text-slate-600 uppercase font-bold tracking-[0.2em]">GPS Triangulation in Progress</div>
                                    </div>
                                </div>
                                <div className="mt-6">
                                    <h4 className="text-xs font-black uppercase text-slate-400 mb-3 tracking-widest">Medical Intelligence</h4>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="p-3 bg-red-50 rounded-xl border border-red-100">
                                            <div className="text-[10px] font-black text-red-400 uppercase">Conditions</div>
                                            <div className="font-bold text-red-900 text-sm">{trackingEmergency.medical_info?.conditions || 'None Reported'}</div>
                                        </div>
                                        <div className="p-3 bg-blue-50 rounded-xl border border-blue-100">
                                            <div className="text-[10px] font-black text-blue-400 uppercase">Blood Group</div>
                                            <div className="font-bold text-blue-900 text-sm">{trackingEmergency.medical_info?.blood_group || 'Not Specified'}</div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div>
                                <h4 className="text-xs font-black uppercase text-slate-400 mb-4 tracking-widest">Response Timeline</h4>
                                <div className="space-y-6 relative ml-4">
                                    <div className="absolute top-0 left-[-16px] w-0.5 h-full bg-slate-100"></div>
                                    {[
                                        { s: 'volunteer', l: 'Volunteer Alerted' },
                                        { s: 'ambulance', l: 'Ambulance Phase' },
                                        { s: 'hospital', l: 'Hospital Triage' },
                                        { s: 'family', l: 'Family Notified' },
                                        { s: 'auto_call', l: 'Auto-Call Logic' }
                                    ].map((step, i) => {
                                        const stagesOrder = ['volunteer', 'ambulance', 'hospital', 'family', 'auto_call', 'completed'];
                                        const currentIdx = stagesOrder.indexOf(trackingEmergency.stage);
                                        const stepActive = i <= currentIdx;
                                        return (
                                            <div key={i} className="relative">
                                                <div className={`absolute top-1 left-[-22px] w-3.5 h-3.5 rounded-full border-2 ${stepActive ? 'bg-red-500 border-red-500' : 'bg-white border-slate-200'
                                                    }`}></div>
                                                <div className={`text-[10px] font-black uppercase tracking-tight ${stepActive ? 'text-slate-800' : 'text-slate-300'}`}>
                                                    {step.l}
                                                </div>
                                                {stepActive && (
                                                    <div className="text-[9px] text-gray-400 font-medium">
                                                        {i === currentIdx ? 'In Progress...' : 'Passed at ' + new Date(trackingEmergency.last_update).toLocaleTimeString()}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="admin-layout">
            {/* Sidebar */}
            <aside className="admin-sidebar">
                <div className="sidebar-brand">
                    <img src="/assets/logo.png" alt="Logo" style={{ height: '35px' }} />
                    <span>MediConnect</span>
                </div>

                <div className="sidebar-nav">
                    <div
                        onClick={() => setView('analytics')}
                        className={`nav-item ${view === 'analytics' ? 'active' : ''}`}
                    >
                        <BarChart3 size={18} /> Overview
                    </div>

                    <div
                        onClick={() => { setView('emergencies'); fetchActiveEmergencies(); }}
                        className={`nav-item ${view === 'emergencies' ? 'active alert-pulse-nav' : ''}`}
                    >
                        <Activity size={18} /> Live Emergencies
                    </div>

                    <div className="nav-category">Roles Management</div>
                    {[
                        { r: 'All', icon: Users },
                        { r: 'Donor', icon: Droplets },
                        { r: 'Receiver', icon: Heart },
                        { r: 'Hospital', icon: Building2 },
                        { r: 'Ambulance', icon: Ambulance },
                        { r: 'Volunteer', icon: Activity },
                        { r: 'Elderly', icon: UserCircle },
                        { r: 'Blood Bank', icon: Droplets }
                    ].map(item => (
                        <div
                            key={item.r}
                            className={`nav-item ${view === 'users' && selectedRole === item.r ? 'active' : ''}`}
                            onClick={() => { setView('users'); setSelectedRole(item.r); }}
                        >
                            <item.icon size={18} /> {item.r === 'All' ? 'All Users' : `${item.r}s`}
                        </div>
                    ))}

                    <div className="nav-category">System</div>
                    <div
                        onClick={() => { setView('audit'); fetchAuditLogs(); }}
                        className={`nav-item ${view === 'audit' ? 'active' : ''}`}
                    >
                        <History size={18} /> Audit Trails
                    </div>
                    <div
                        onClick={() => setView('settings')}
                        className={`nav-item ${view === 'settings' ? 'active' : ''}`}
                    >
                        <Settings size={18} /> Settings
                    </div>

                    <div className="nav-category">Switch Dashboards</div>
                    <div className="nav-item" onClick={() => navigate('/donor#dashboard')}><Droplets size={18} /> Donor Dashboard</div>
                    <div className="nav-item" onClick={() => navigate('/receiver#dashboard')}><Heart size={18} /> Receiver Dashboard</div>
                    <div className="nav-item" onClick={() => navigate('/hospital#dashboard')}><Building2 size={18} /> Hospital Dashboard</div>
                    <div className="nav-item" onClick={() => navigate('/ambulance#dashboard')}><Ambulance size={18} /> Ambulance Dashboard</div>
                    <div className="nav-item" onClick={() => navigate('/elderly#dashboard')}><UserCircle size={18} /> Elderly Dashboard</div>
                    <div className="nav-item" onClick={() => navigate('/volunteer#dashboard')}><Activity size={18} /> Volunteer Dashboard</div>

                </div>

                <div style={{ padding: '20px', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                    <div className="nav-item" onClick={handleLogout} style={{ color: '#ef4444' }}>
                        <LogOut size={18} /> Logout
                    </div>
                </div>
            </aside>

            {/* Main */}
            <main className="admin-main">
                <header className="admin-topbar">
                    <div className="topbar-left">
                        <h2 style={{ fontSize: '1.2rem', fontWeight: '800' }}>
                            {view === 'analytics' ? 'Dashboard Overview' : view === 'emergencies' ? 'Live Response Hub' : view === 'users' ? `User Directory: ${selectedRole}` : 'Account Settings'}
                        </h2>
                    </div>
                    <div className="topbar-right">
                        <div style={{ textAlign: 'right', marginRight: '15px' }}>
                            <div style={{ fontWeight: '700', fontSize: '0.9rem' }}>{adminProfile?.full_name}</div>
                            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>System Admin</div>
                        </div>
                        <button
                            className="action-btn"
                            onClick={handleLogout}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                color: '#ef4444',
                                borderColor: '#fecaca',
                                padding: '8px 16px'
                            }}
                        >
                            <LogOut size={16} /> Logout
                        </button>
                    </div>
                </header>

                <div className="admin-content">
                    {systemError && (
                        <div style={{ background: '#fee2e2', color: '#b91c1c', padding: '15px', borderRadius: '10px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <AlertCircle size={18} /> {systemError}
                        </div>
                    )}
                    {view === 'analytics' && renderAnalytics()}
                    {view === 'emergencies' && renderEmergencies()}
                    {view === 'users' && renderUsers()}
                    {view === 'audit' && (
                        <div className="fade-in">
                            <div className="data-card">
                                <div className="table-header">
                                    <h3>System-Wide Audit Trail</h3>
                                    <div className="flex gap-2">
                                        <button className="nav-pill-btn" onClick={fetchAuditLogs}><RefreshCcw size={14} /> Refresh</button>
                                    </div>
                                </div>
                                <div className="table-container">
                                    <table className="admin-table">
                                        <thead>
                                            <tr>
                                                <th>Timestamp</th>
                                                <th>Event</th>
                                                <th>User / Entity</th>
                                                <th>Details</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {userHistory.map((l, i) => (
                                                <tr key={i}>
                                                    <td className="text-xs font-mono">{new Date(l.timestamp).toLocaleString()}</td>
                                                    <td><span className="role-tag" style={{ background: '#f1f5f9', color: '#475569' }}>{l.event_type}</span></td>
                                                    <td className="text-xs font-bold">{l.user_id}</td>
                                                    <td className="text-xs text-slate-600">{l.message}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}
                    {view === 'settings' && (

                        <div className="data-card" style={{ padding: '40px', maxWidth: '500px' }}>
                            <h3>Admin Security</h3>
                            <p className="text-muted" style={{ marginBottom: '30px' }}>Update your administrator access credentials.</p>
                            <form onSubmit={async (e) => {
                                e.preventDefault();
                                const pass = e.target.password.value;
                                if (pass) {
                                    const res = await api.post('/admin/change-password', { new_password: pass });
                                    if (res.success) alert("Password updated");
                                }
                            }}>
                                <div className="form-group" style={{ marginBottom: '20px' }}>
                                    <label>New Password</label>
                                    <input type="password" name="password" className="wizard-input" required />
                                </div>
                                <button type="submit" className="nav-pill-btn" style={{ background: '#0077b6', color: 'white' }}>Save Changes</button>
                            </form>
                        </div>
                    )}
                </div>
            </main>

            {/* Modals */}
            {zoomImage && (
                <div className="admin-modal" onClick={() => setZoomImage(null)}>
                    <div className="modal-content" style={{ width: '1000px', maxWidth: '95vw' }} onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <div className="header-title">
                                <Maximize2 size={20} className="text-accent" />
                                <h3>{zoomImage.type === 'id' ? 'User ID / Document Verification' : 'Profile Photo View'}</h3>
                            </div>
                            <button className="modal-close-btn" onClick={() => setZoomImage(null)}>
                                <X size={20} />
                            </button>
                        </div>
                        <div className="modal-body viewer-body">
                            {zoomImage.url.toLowerCase().endsWith('.pdf') ? (
                                <iframe src={zoomImage.url} title="ID Proof" className="document-iframe" />
                            ) : (
                                <div className="image-scroll-container">
                                    <img src={zoomImage.url} alt="ID Document" className="document-image" />
                                </div>
                            )}
                        </div>
                        <div className="modal-footer">
                            <div className="footer-info">
                                <AlertCircle size={14} />
                                <span>{zoomImage.type === 'id' ? 'Verify authenticity before approval' : 'User profile representation'}</span>
                            </div>
                            <a href={zoomImage.url} download target="_blank" rel="noopener noreferrer" className="download-btn">
                                <Download size={16} /> Download {zoomImage.type === 'id' ? 'ID Proof' : 'Photo'}
                            </a>
                        </div>
                    </div>
                </div>
            )}

            {showProfile && selectedUser && (
                <div className="admin-modal" onClick={() => setShowProfile(false)}>
                    <div className="modal-content" onClick={e => e.stopPropagation()} style={{ width: '600px' }}>
                        <div className="modal-header">
                            <div className="header-title">
                                <UserCircle size={20} className="text-accent" />
                                <h3>User Profile Details</h3>
                            </div>
                            <button className="modal-close-btn" onClick={() => setShowProfile(false)}>
                                <X size={20} />
                            </button>
                        </div>
                        <div className="modal-body">
                            <div style={{ textAlign: 'center', marginBottom: '30px' }}>
                                <img src={selectedUser.profile_photo ? `${backendUrl}/${selectedUser.profile_photo}` : '/assets/default_avatar.png'} style={{ width: '120px', height: '120px', borderRadius: '50%', objectFit: 'cover', border: '4px solid #f1f5f9' }} />
                                <h2 style={{ marginTop: '15px' }}>{selectedUser.full_name}</h2>
                                <span className={`role-tag role-${selectedUser.role.toLowerCase()}`}>{selectedUser.role}</span>
                            </div>
                            <div className="profile-details" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                                <div>
                                    <label className="text-muted" style={{ fontSize: '0.8rem' }}>Email Address</label>
                                    <div style={{ fontWeight: '600' }}>{selectedUser.email}</div>
                                </div>
                                <div>
                                    <label className="text-muted" style={{ fontSize: '0.8rem' }}>Phone Number</label>
                                    <div style={{ fontWeight: '600' }}>{selectedUser.phone}</div>
                                </div>
                                <div style={{ gridColumn: 'span 2' }}>
                                    <label className="text-muted" style={{ fontSize: '0.8rem' }}>Full Address</label>
                                    <div style={{ fontWeight: '600' }}>{selectedUser.address}, {selectedUser.place}, {selectedUser.district}</div>
                                </div>
                                <div>
                                    <label className="text-muted" style={{ fontSize: '0.8rem' }}>Account Created</label>
                                    <div style={{ fontWeight: '600' }}>{new Date(selectedUser.created_at).toLocaleDateString()}</div>
                                </div>
                                <div>
                                    <label className="text-muted" style={{ fontSize: '0.8rem' }}>Last Login</label>
                                    <div style={{ fontWeight: '600' }}>{selectedUser.last_login ? new Date(selectedUser.last_login).toLocaleString() : 'Never'}</div>
                                </div>
                            </div>
                        </div>
                        <div className="modal-footer">
                            <button className="nav-pill-btn" style={{ flex: 1, background: '#f1f5f9', color: '#1e293b' }} onClick={() => setShowProfile(false)}>Close Profile</button>
                            <button className="nav-pill-btn" style={{ flex: 1, background: '#0077b6', color: 'white' }} onClick={() => { fetchHistory(selectedUser); setShowProfile(false); }}>View History</button>
                        </div>
                    </div>
                </div>
            )}

            {selectedUser && !showProfile && (
                <div className="admin-modal" onClick={() => setSelectedUser(null)}>
                    <div className="modal-content" onClick={e => e.stopPropagation()} style={{ width: '800px' }}>
                        <div className="modal-header">
                            <div className="header-title">
                                <History size={20} className="text-accent" />
                                <h3>Activity History: {selectedUser.full_name}</h3>
                            </div>
                            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                                <button className="nav-pill-btn" onClick={() => handleExportHistory(selectedUser.id)} style={{ fontSize: '0.8rem' }}>
                                    <Download size={14} style={{ marginRight: '5px' }} /> Export CSV
                                </button>
                                <button className="modal-close-btn" onClick={() => setSelectedUser(null)}>
                                    <X size={20} />
                                </button>
                            </div>
                        </div>
                        <div className="modal-body">
                            <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                                <table className="admin-table">
                                    <thead>
                                        <tr>
                                            <th>Action</th>
                                            <th>Details</th>
                                            <th>Timestamp</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {userHistory.map((h, i) => (
                                            <tr key={i}>
                                                <td><span className="badge-blue">{h.action}</span></td>
                                                <td style={{ fontSize: '0.85rem' }}>{h.details}</td>
                                                <td style={{ fontSize: '0.8rem', color: '#64748b' }}>{new Date(h.timestamp).toLocaleString()}</td>
                                            </tr>
                                        ))}
                                        {userHistory.length === 0 && <tr><td colSpan="3" style={{ textAlign: 'center', padding: '20px' }}>No logs found for this user.</td></tr>}
                                    </tbody>
                                </table>
                            </div>
                            {selectedUser.id_proof && (
                                <div style={{ marginTop: '30px', padding: '20px', background: '#f8fafc', borderRadius: '12px', border: '1px solid var(--admin-border)' }}>
                                    <h4 style={{ marginBottom: '10px' }}>Identity Proof Attached</h4>
                                    <img
                                        src={`${backendUrl}/${selectedUser.id_proof}`}
                                        style={{ width: '200px', borderRadius: '8px', cursor: 'pointer', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}
                                        onClick={() => setZoomImage({ url: `${backendUrl}/${selectedUser.id_proof}`, type: 'id' })}
                                    />
                                </div>
                            )}
                        </div>
                        <div className="modal-footer">
                            <button className="nav-pill-btn" style={{ width: '100%', background: '#f1f5f9', color: '#1e293b' }} onClick={() => setSelectedUser(null)}>Dismiss</button>
                        </div>
                    </div>
                </div>
            )}

            {renderTrackingModal()}

            {/* Inline CSS Utilities */}
            <style>{`
                .fade-in { animation: fadeIn 0.4s ease-out; }
                @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
                .role-tag { padding: 4px 10px; border-radius: 6px; font-size: 0.75rem; font-weight: 700; text-transform: uppercase; }
                .role-donor { background: #fee2e2; color: #b91c1c; }
                .role-receiver { background: #ffedd5; color: #9a3412; }
                .role-hospital { background: #e0f2fe; color: #0369a1; }
                .role-ambulance { background: #dcfce7; color: #15803d; }
                .role-volunteer { background: #ede9fe; color: #6d28d9; }
                .role-elderly { background: #f3f4f6; color: #374151; }
                .role-bloodbank { background: #fee2e2; color: #b91c1c; }
                .role-admin { background: #1e293b; color: white; }
                .badge-blue { background: #dbeafe; color: #1e40af; padding: 2px 8px; border-radius: 4px; font-size: 0.75rem; }
                .badge-red { background: #fee2e2; color: #991b1b; padding: 2px 8px; border-radius: 4px; }
                .badge-green { background: #dcfce7; color: #166534; padding: 2px 8px; border-radius: 4px; }
                .admin-loader { height: 100vh; display: flex; align-items: center; justify-content: center; font-size: 1.2rem; font-weight: 700; color: #0077b6; }
                .alert-pulse-nav { border-left: 4px solid #ef4444 !important; background: rgba(239, 68, 68, 0.1) !important; color: #ef4444 !important; }
            `}</style>
        </div>
    );
};

export default AdminDashboard;
