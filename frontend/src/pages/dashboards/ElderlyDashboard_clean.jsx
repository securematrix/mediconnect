import React, { useState, useEffect, useRef } from 'react';
import {
    AlertCircle,
    Heart,
    History,
    User,
    Phone,
    MapPin,
    CheckCircle,
    Clock,
    ShieldAlert,
    Navigation,
    Activity,
    Info,
    Plus,
    Trash2
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import Header from '../../components/landing/Header';
import Footer from '../../components/landing/Footer';
import HeroSlider from '../../components/landing/HeroSlider';
import AboutSection from '../../components/landing/AboutSection';
import ElderlyServicesSection from '../../components/landing/ElderlyServicesSection';
import ContentSection from '../../components/landing/ContentSection';
import ContactSection from '../../components/landing/ContactSection';
import '../../App.css';
import '../../styles/DonorDashboard.css';

const ElderlyDashboard = () => {
    const { user } = useAuth();
    const [activeSection, setActiveSection] = useState('Dashboard');
    const [history, setHistory] = useState([]);
    const [profile, setProfile] = useState(null);
    const [activeSOS, setActiveSOS] = useState(null);
    const [isPressing, setIsPressing] = useState(false);
    const [pressProgress, setPressProgress] = useState(0);
    const [loading, setLoading] = useState(true);
    const pressTimer = useRef(null);
    const pressInterval = useRef(null);

    // Fetch initial data
    useEffect(() => {
        const fetchData = async () => {
            try {
                const [profRes, histRes] = await Promise.all([
                    api.get('/elderly/profile'),
                    api.get('/elderly/history')
                ]);
                if (profRes.success) setProfile(profRes.data);
                if (histRes.success) {
                    setHistory(histRes.data);
                    const activeAlert = histRes.data.find(h => h.status === 'pending' || h.status === 'active_assistance');
                    if (activeAlert) setActiveSOS(activeAlert);
                }
            } catch (err) {
                console.error("Dashboard error:", err);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, []);

    // Active SOS Polling / Location Sharing
    useEffect(() => {
        let locationInterval;
        let statusInterval;

        if (activeSOS) {
            // Share location every 10 seconds
            locationInterval = setInterval(() => {
                if ("geolocation" in navigator) {
                    navigator.geolocation.getCurrentPosition(async (position) => {
                        const locStr = `${position.coords.latitude}, ${position.coords.longitude}`;
                        await api.post('/elderly/location/share', { location: locStr });
                    });
                }
            }, 10000);

            // Poll for status updates
            statusInterval = setInterval(async () => {
                try {
                    const res = await api.get('/elderly/history');
                    if (res.success) {
                        const current = res.data.find(h => h._id === activeSOS._id);
                        if (current) {
                            setActiveSOS(current);
                            if (current.status === 'completed') {
                                setActiveSOS(null);
                                alert("Emergency assistance completed. You are safe now.");
                            }
                        }
                    }
                } catch (err) {
                    console.error("Status poll error:", err);
                }
            }, 5000);
        }

        return () => {
            clearInterval(locationInterval);
            clearInterval(statusInterval);
        };
    }, [activeSOS]);

    const handleSOSStart = () => {
        if (activeSOS) return;
        setIsPressing(true);
        setPressProgress(0);

        let start = Date.now();
        pressInterval.current = setInterval(() => {
            let elapsed = Date.now() - start;
            let progress = Math.min((elapsed / 3000) * 100, 100);
            setPressProgress(progress);
        }, 50);

        pressTimer.current = setTimeout(async () => {
            triggerSOS();
        }, 3000);
    };

    const handleSOSEnd = () => {
        clearTimeout(pressTimer.current);
        clearInterval(pressInterval.current);
        setIsPressing(false);
        setPressProgress(0);
    };

    const triggerSOS = async () => {
        setIsPressing(false);
        setPressProgress(0);
        try {
            const locRes = await new Promise((resolve) => {
                if ("geolocation" in navigator) {
                    navigator.geolocation.getCurrentPosition(
                        (pos) => resolve(`${pos.coords.latitude}, ${pos.coords.longitude}`),
                        () => resolve("Manual Location Check")
                    );
                } else resolve("Manual Location Check");
            });

            const res = await api.post('/elderly/sos', { location: locRes });
            if (res.success) {
                setActiveSOS(res.data);
                const histRes = await api.get('/elderly/history');
                if (histRes.success) setHistory(histRes.data);
            }
        } catch (err) {
            alert("SOS Trigger Failed. Please call family directly.");
        }
    };

    const handleProfileUpdate = async (e) => {
        e.preventDefault();
        try {
            const res = await api.put('/elderly/profile', profile);
            if (res.success) alert("Medical details updated successfully!");
        } catch (err) {
            alert("Update failed.");
        }
    };

    const addFamilyMember = () => {
        const members = profile.family_members || [];
        setProfile({
            ...profile,
            family_members: [...members, { name: '', phone: '', relation: '' }]
        });
    };

    const removeFamilyMember = (index) => {
        const members = [...profile.family_members];
        members.splice(index, 1);
        setProfile({ ...profile, family_members: members });
    };

    const updateFamilyMember = (index, field, value) => {
        const members = [...profile.family_members];
        members[index][field] = value;
        setProfile({ ...profile, family_members: members });
    };

    const renderAlertFlow = () => {
        if (!activeSOS) return null;

        const stages = [
            { id: 'volunteer', label: 'Nearby Volunteer Alerted', icon: CheckCircle },
            { id: 'ambulance', label: 'Ambulance Dispatch Phase', icon: Phone },
            { id: 'hospital', label: 'Hospital Emergency Alert', icon: Activity },
            { id: 'family', label: 'Family Notification Phase', icon: Heart }
        ];

        const currentIdx = stages.findIndex(s => s.id === activeSOS.stage);

        return (
            <div className="alert-flow-container card mt-6 border-red-500 border-2 bg-red-50 animate-pulse">
                <h3 className="flex items-center gap-2 text-red-600 mb-4">
                    <ShieldAlert /> SOS Alert Active - Help is coming!
                </h3>
                <div className="flex flex-col gap-3">
                    {stages.map((s, idx) => (
                        <div key={s.id} className={`flex items-center gap-3 ${idx <= currentIdx ? 'text-red-700 font-bold' : 'text-gray-400'}`}>
                            {idx <= currentIdx ? <s.icon size={20} /> : <Clock size={20} />}
                            <span>{s.label}</span>
                            {idx === currentIdx && <span className="ml-auto text-xs uppercase animate-bounce">Live</span>}
                        </div>
                    ))}
                </div>
            </div>
        );
    };

    const renderDashboardOverview = () => (
        <div className="dashboard-content text-center">
            <div className={`welcome-banner mb-8 ${sessionStorage.getItem('welcomed') ? 'hidden' : ''}`}>
                <h1 className="text-4xl font-bold text-slate-800">Welcome back, {user?.full_name}</h1>
                <p className="text-gray-500 mt-2">Your safety is our priority. Hold the button for SOS.</p>
                {sessionStorage.setItem('welcomed', 'true')}
            </div>

            <div className="sos-zone py-12 flex flex-col items-center">
                <div
                    className={`sos-outer ${isPressing ? 'pressing' : ''} ${activeSOS ? 'active-alert' : ''}`}
                    onMouseDown={handleSOSStart}
                    onMouseUp={handleSOSEnd}
                    onMouseLeave={handleSOSEnd}
                    onTouchStart={handleSOSStart}
                    onTouchEnd={handleSOSEnd}
                >
                    <div className="sos-inner">
                        {activeSOS ? (
                            <div className="text-red-600 font-bold text-2xl uppercase">Alert Sent</div>
                        ) : isPressing ? (
                            <div className="text-white text-4xl font-black">
                                {Math.ceil(3 - (pressProgress / 100 * 3))}s
                            </div>
                        ) : (
                            <span className="text-7xl">SOS</span>
                        )}
                        {isPressing && (
                            <svg className="sos-progress-svg" viewBox="0 0 100 100">
                                <circle
                                    cx="50" cy="50" r="48"
                                    className="sos-progress-circle"
                                    style={{ strokeDashoffset: 301 - (301 * pressProgress / 100) }}
                                />
                            </svg>
                        )}
                    </div>
                </div>
                <p className="mt-8 text-gray-500 font-medium">
                    {activeSOS ? 'Emergency services have been notified. Stay calm.' : 'LONG PRESS (3 SECONDS) TO ACTIVATE'}
                </p>
            </div>

            {renderAlertFlow()}
        </div>
    );

    const renderMedical = () => (
        <div className="animate-fade-in max-w-2xl mx-auto">
            <h2 className="section-title text-center">Medical Information</h2>
            <form onSubmit={handleProfileUpdate} className="flex flex-col gap-6">
                <div className="card">
                    <h3 className="mb-4 flex items-center gap-2 text-secondary"><Activity size={20} /> Medical Profile</h3>
                    <div className="flex flex-col gap-4">
                        <div>
                            <label className="text-xs font-bold text-gray-400 uppercase">Chronic Conditions</label>
                            <textarea
                                className="w-full mt-1 p-3 bg-gray-50 border rounded-lg min-h-[80px]"
                                placeholder="E.g. Diabetes, Hypertension..."
                                value={profile?.chronic_conditions || ''}
                                onChange={e => setProfile({ ...profile, chronic_conditions: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-gray-400 uppercase">Allergies</label>
                            <input
                                className="w-full mt-1 p-3 bg-gray-50 border rounded-lg"
                                placeholder="E.g. Peanuts, Penicillin..."
                                value={profile?.allergies || ''}
                                onChange={e => setProfile({ ...profile, allergies: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-gray-400 uppercase">Current Medications</label>
                            <textarea
                                className="w-full mt-1 p-3 bg-gray-50 border rounded-lg"
                                placeholder="List your daily medicines..."
                                value={profile?.medicines || ''}
                                onChange={e => setProfile({ ...profile, medicines: e.target.value })}
                            />
                        </div>
                    </div>
                </div>

                <div className="card">
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="m-0 flex items-center gap-2 text-red-500"><Phone size={20} /> Family Contacts</h3>
                        <button
                            type="button"
                            className="text-secondary flex items-center gap-1 text-sm font-bold"
                            onClick={addFamilyMember}
                        >
                            <Plus size={16} /> Add Member
                        </button>
                    </div>
                    <div className="flex flex-col gap-4">
                        {(profile?.family_members || []).map((member, idx) => (
                            <div key={idx} className="p-4 bg-gray-50 rounded-xl border flex gap-4 items-end">
                                <div className="flex-1">
                                    <label className="text-[10px] font-bold text-gray-400 uppercase">Name</label>
                                    <input
                                        className="w-full mt-1 p-2 bg-white border rounded"
                                        value={member.name}
                                        onChange={e => updateFamilyMember(idx, 'name', e.target.value)}
                                    />
                                </div>
                                <div className="flex-1">
                                    <label className="text-[10px] font-bold text-gray-400 uppercase">Phone</label>
                                    <input
                                        className="w-full mt-1 p-2 bg-white border rounded"
                                        value={member.phone}
                                        onChange={e => updateFamilyMember(idx, 'phone', e.target.value)}
                                    />
                                </div>
                                <div className="flex-1">
                                    <label className="text-[10px] font-bold text-gray-400 uppercase">Relation</label>
                                    <input
                                        className="w-full mt-1 p-2 bg-white border rounded"
                                        value={member.relation}
                                        onChange={e => updateFamilyMember(idx, 'relation', e.target.value)}
                                    />
                                </div>
                                <button
                                    type="button"
                                    className="p-2 text-red-400 hover:text-red-600"
                                    onClick={() => removeFamilyMember(idx)}
                                >
                                    <Trash2 size={20} />
                                </button>
                            </div>
                        ))}
                        {(!profile?.family_members || profile?.family_members.length === 0) && (
                            <div className="text-center py-6 text-gray-400 italic">No family contacts saved. Please add at least one.</div>
                        )}
                    </div>
                </div>

                <button type="submit" className="primary-btn py-4 text-xl">Save Emergency Profile</button>
            </form>
        </div>
    );

    const renderHistory = () => (
        <div className="animate-fade-in max-w-4xl mx-auto">
            <h2 className="section-title">Emergency Log History</h2>
            <div className="flex flex-col gap-4">
                {history.map((h, idx) => (
                    <div key={idx} className="card flex justify-between items-center group hover:border-red-200 transition-colors">
                        <div className="flex items-center gap-4">
                            <div className={`p-4 rounded-full ${h.status === 'completed' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600 animate-pulse'}`}>
                                <ShieldAlert />
                            </div>
                            <div>
                                <h4 className="m-0 text-lg font-bold">{h.patient_name || 'Emergency SOS'}</h4>
                                <div className="text-gray-500 text-sm flex items-center gap-4 mt-1">
                                    <span className="flex items-center gap-1"><Clock size={14} /> {new Date(h.created_at).toLocaleString()}</span>
                                    <span className="flex items-center gap-1"><MapPin size={14} /> {h.location}</span>
                                </div>
                            </div>
                        </div>
                        <div className="text-right">
                            <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${h.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
                                }`}>
                                {h.status}
                            </span>
                            <div className="text-[10px] font-bold text-gray-400 mt-2 uppercase tracking-tighter">Outcome Recorded</div>
                        </div>
                    </div>
                ))}
                {history.length === 0 && (
                    <div className="text-center py-20 card opacity-50 border-dashed">
                        <History size={48} className="mx-auto mb-4" />
                        <h3>No recorded emergencies</h3>
                        <p>We are glad you haven't needed this feature yet.</p>
                    </div>
                )}
            </div>
        </div>
    );

    const renderDashboard = () => {
        if (loading) return (
            <div className="flex-center h-screen bg-white">
                <div className="text-center">
                    <div className="loading-spinner mx-auto mb-4"></div>
                    <p className="text-gray-500 font-medium tracking-widest uppercase text-xs">Initializing Secure Link...</p>
                </div>
            </div>
        );

        return (
            <div className="dashboard-hub-section pt-10 min-h-screen">
                <div className="donor-layout flex flex-col md:flex-row gap-8 max-w-7xl mx-auto px-6">
                    <div className="volunteer-sidebar md:w-64">
                        <h3 className="sidebar-title">Safety Menu</h3>
                        <nav className="sidebar-nav">
                            <button className={`sidebar-item ${activeSection === 'Dashboard' ? 'active' : ''}`} onClick={() => setActiveSection('Dashboard')}>
                                <Navigation size={20} /> <span>SOS Dashboard</span>
                            </button>
                            <button className={`sidebar-item ${activeSection === 'Medical' ? 'active' : ''}`} onClick={() => setActiveSection('Medical')}>
                                <Activity size={20} /> <span>Medical Info</span>
                            </button>
                            <button className={`sidebar-item ${activeSection === 'History' ? 'active' : ''}`} onClick={() => setActiveSection('History')}>
                                <History size={20} /> <span>SOS History</span>
                            </button>
                        </nav>

                        <div className="mt-8 p-4 bg-red-50 border border-red-100 rounded-xl text-[10px] text-red-600 font-bold uppercase leading-relaxed">
                            <ShieldAlert size={16} className="mb-2" />
                            Use the SOS button only in real medical emergencies. Every alert triggers local responders.
                        </div>
                    </div>

                    <div className="volunteer-main-content flex-1">
                        {activeSection === 'Dashboard' && renderDashboardOverview()}
                        {activeSection === 'Medical' && renderMedical()}
                        {activeSection === 'History' && renderHistory()}
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="volunteer-dashboard-container">
            <Header />
            <HeroSlider />
            {renderDashboard()}
            <AboutSection />
            <ElderlyServicesSection />
            <ContentSection />
            <ContactSection />


            <style>{`
                .sos-zone { perspective: 1000px; }
                .sos-outer {
                    width: 250px; height: 250px; background: #fee2e2; border-radius: 50%;
                    padding: 20px; cursor: pointer; transition: all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
                    box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.4);
                }
                .sos-outer.pressing { transform: scale(0.95); box-shadow: 0 0 0 30px rgba(239, 68, 68, 0); }
                .sos-outer.active-alert { animation: pulse-red 2s infinite; border: 8px solid #ef4444; }
                .sos-inner {
                    width: 100%; height: 100%; background: white; border-radius: 50%;
                    display: flex; flex-direction: column; align-items: center; justify-content: center;
                    position: relative; box-shadow: inset 0 2px 10px rgba(0,0,0,0.1), 0 10px 20px rgba(0,0,0,0.1);
                }
                .sos-outer.pressing .sos-inner { background: #ef4444; }
                .sos-inner span { color: #ef4444; font-weight: 900; letter-spacing: -2px; }
                .sos-progress-svg { position: absolute; top: -10px; left: -10px; width: calc(100% + 20px); height: calc(100% + 20px); transform: rotate(-90deg); }
                .sos-progress-circle { fill: none; stroke: #ef4444; stroke-width: 4; stroke-dasharray: 301; stroke-linecap: round; transition: stroke-dashoffset 0.05s linear; }
                @keyframes pulse-red {
                    0% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.7); }
                    70% { box-shadow: 0 0 0 30px rgba(239, 68, 68, 0); }
                    100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); }
                }
                .welcome-banner { animation: fade-up 0.8s ease-out; }
                @keyframes fade-up { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
            `}</style>
        </div>
    );
};

export default ElderlyDashboard;
