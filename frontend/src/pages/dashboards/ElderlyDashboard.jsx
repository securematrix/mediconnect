import React, { useState, useEffect, useRef, useCallback } from 'react';

import { useLocation } from 'react-router-dom';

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

    Plus,

    Trash2,

    MessageSquare,

    Send,

    X,

    UserCheck,

    Bell,

    LogOut,

    Shield,

    Menu,

    Siren,

    Search,

    Link2,

    Link2Off,

    Ambulance,

    CalendarClock,

    BookMarked,

    Bookmark,

    CheckCircle2,

    LayoutDashboard,

    Settings,

    Camera,

    FileText,

    Eye,

    EyeOff,

    ShieldCheck,

    Info,

    Droplet

} from 'lucide-react';

import { validatePhone, validateName, sanitizePhone, sanitizeName, PHONE_ERROR_MESSAGE, NAME_ERROR_MESSAGE } from '../../utils/validation';

import AICompanion from '../../components/ai/AICompanion';

import api from '../../services/api';

import API_BASE_URL from '../../config/api';

import { useAuth } from '../../context/AuthContext';

import Header from '../../components/landing/Header';

import Footer from '../../components/landing/Footer';

import HeroSlider from '../../components/landing/HeroSlider';

import AboutSection from '../../components/landing/AboutSection';

import ElderlyServicesSection from '../../components/landing/ElderlyServicesSection';

import ContentSection from '../../components/landing/ContentSection';

import ContactSection from '../../components/landing/ContactSection';

import '../../App.css';

import '../../styles/VolunteerDashboard.css';

import '../../styles/ElderlyDashboard.css';
import BloodRequestChatPanel from '../../components/BloodRequestChatPanel';




const BASE_URL = API_BASE_URL.replace('/api', '');



const KERALA_DISTRICTS_LIST = [

    "Alappuzha", "Ernakulam", "Idukki", "Kannur", "Kasaragod", "Kollam",

    "Kottayam", "Kozhikode", "Malappuram", "Palakkad", "Pathanamthitta",

    "Thiruvananthapuram", "Thrissur", "Wayanad"

];

const ALL_BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];



// ─── CHAT PANEL ──────────────────────────────────────────────────────────────

const ChatPanel = ({ volunteer, onClose }) => {

    const [messages, setMessages] = useState([]);

    const [text, setText] = useState('');

    const [loading, setLoading] = useState(true);

    const bottomRef = useRef(null);



    const fetchMessages = useCallback(async () => {

        try {

            const res = await api.get(`/elderly/messages/${volunteer.volunteer_id}`);

            if (res.success) setMessages(res.data);

        } catch (e) { console.error(e); }

        finally { setLoading(false); }

    }, [volunteer.volunteer_id]);



    useEffect(() => {

        fetchMessages();

        const iv = setInterval(fetchMessages, 5000);

        return () => clearInterval(iv);

    }, [fetchMessages]);



    useEffect(() => {

        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });

    }, [messages]);



    const sendMessage = async () => {

        if (!text.trim()) return;

        try {

            const res = await api.post(`/elderly/messages/${volunteer.volunteer_id}`, { message: text });

            if (res.success) { setMessages(prev => [...prev, res.data]); setText(''); }

        } catch (e) { console.error(e); }

    };



    const imgSrc = volunteer.profile_pic ? `${BASE_URL}/${volunteer.profile_pic}` : null;



    return (

        <div className="eld-chat-overlay">

            <div className="eld-chat-panel">

                <div className="eld-chat-header">

                    <div className="eld-chat-avatar">

                        {imgSrc ? <img src={imgSrc} alt={volunteer.name} /> : <User size={20} />}

                    </div>

                    <div>

                        <div className="eld-chat-name">{volunteer.name}</div>

                        <div className="eld-chat-sub">Your Volunteer · {volunteer.place}</div>

                    </div>

                    <button className="eld-chat-close" onClick={onClose}><X size={20} /></button>

                </div>



                <div className="eld-chat-messages">

                    {loading ? (

                        <div className="eld-chat-empty">Loading...</div>

                    ) : messages.length === 0 ? (

                        <div className="eld-chat-empty">No messages yet. Say hello! 👋</div>

                    ) : (

                        messages.map(m => {

                            const isMe = m.sender_role === 'Elderly';

                            return (

                                <div key={m._id} className={`eld-msg-row ${isMe ? 'eld-msg-me' : 'eld-msg-them'}`}>

                                    <div className="eld-msg-bubble">{m.message}</div>

                                    <div className="eld-msg-time">

                                        {m.sent_at ? new Date(m.sent_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}

                                    </div>

                                </div>

                            );

                        })

                    )}

                    <div ref={bottomRef} />

                </div>



                <div className="eld-chat-input-row">

                    <input

                        className="eld-chat-input"

                        placeholder="Type a message..."

                        value={text}

                        onChange={e => setText(e.target.value)}

                        onKeyDown={e => e.key === 'Enter' && sendMessage()}

                    />

                    <button className="eld-chat-send" onClick={sendMessage}><Send size={18} /></button>

                </div>

            </div>

        </div>

    );

};



// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────

const ElderlyDashboard = () => {

    const { user, logout, updateUser } = useAuth();

    const location = useLocation();

    const [activeSection, setActiveSection] = useState('Dashboard');

    const [history, setHistory] = useState([]);

    const [profile, setProfile] = useState(null);

    const [activeSOS, setActiveSOS] = useState(null);
    const [simStage, setSimStage] = useState(0);
    const [realTimeErrors, setRealTimeErrors] = useState({});

    const [isPressing, setIsPressing] = useState(false);

    const [pressProgress, setPressProgress] = useState(0);

    const [loading, setLoading] = useState(true);

    const pressTimer = useRef(null);

    const pressInterval = useRef(null);



    // Volunteer / messaging

    const [myVolunteers, setMyVolunteers] = useState([]);

    const [chatVolunteer, setChatVolunteer] = useState(null);

    const [totalUnread, setTotalUnread] = useState(0);



    // Voice SOS state

    const [isVoiceActive, setIsVoiceActive] = useState(false);

    const [isListening, setIsListening] = useState(false);

    const recognitionRef = useRef(null);



    const [myBloodRequests, setMyBloodRequests] = useState([]);

    const [requestForm, setRequestForm] = useState({

        name: '', phone: '', address: '', place: '', district: '', bloodGroup: '', units: '', urgency: 'Normal'

    });
    const [chatRequestId, setChatRequestId] = useState(null);



    // Ambulance connection

    const [myAmbulance, setMyAmbulance] = useState(null);

    const [ambuSearchDistrict, setAmbuSearchDistrict] = useState('');

    const [ambuSearchPlace, setAmbuSearchPlace] = useState('');

    const [ambuSearchResults, setAmbuSearchResults] = useState([]);

    const [ambuSearchLoading, setAmbuSearchLoading] = useState(false);

    const [ambuTripStatus, setAmbuTripStatus] = useState(null);



    // Pre-booking state

    const [prebookForm, setPrebookForm] = useState({

        name: '', contact_number: '', pickup_date: '', pickup_time: '',

        pickup_place: '', pickup_lat: null, pickup_lng: null,

        drop_place: '', drop_address: '', drop_lat: null, drop_lng: null, need: ''

    });

    

    const handlePrebookInputChange = (e) => {

        const { name, value } = e.target;

        let processedValue = value;

        const newErrors = { ...realTimeErrors };



        if (name === 'name') {

            processedValue = sanitizeName(value);

            if (processedValue.length > 0 && !validateName(processedValue)) newErrors.prebookName = NAME_ERROR_MESSAGE;

            else delete newErrors.prebookName;

        } else if (name === 'contact_number') {

            processedValue = sanitizePhone(value);

            if (processedValue.length > 0 && processedValue.length !== 10) newErrors.prebookPhone = "Phone number must be exactly 10 digits";

            else delete newErrors.prebookPhone;

        }

        

        setRealTimeErrors(newErrors);

        setPrebookForm(prev => ({ ...prev, [name]: processedValue }));

    };

    const [myPrebookings, setMyPrebookings] = useState([]);

    const [prebookSubmitting, setPrebookSubmitting] = useState(false);

    const [showPrebookForm, setShowPrebookForm] = useState(false);

    const [pickingMap, setPickingMap] = useState(null); // 'pickup' | 'drop' | null

    const mapRef = useRef(null);

    const leafletMap = useRef(null);

    const leafletMarker = useRef(null);



    // Organ Search State

    const [organSearchBloodGroup, setOrganSearchBloodGroup] = useState('');

    const [organSearchOrganType, setOrganSearchOrganType] = useState('');

    const [organSearchDistrict, setOrganSearchDistrict] = useState('');

    const [organSearchResults, setOrganSearchResults] = useState([]);

    const [organSearchLoading, setOrganSearchLoading] = useState(false);

    const [organSearchDone, setOrganSearchDone] = useState(false);

    const [organRequestingId, setOrganRequestingId] = useState(null);

    const [myOrganRequests, setMyOrganRequests] = useState([]);



    const [profileForm, setProfileForm] = useState({

        fullName: user?.full_name || '',

        phone: user?.phone || '',

        district: user?.district || '',

        place: user?.place || '',

        address: user?.address || ''

    });



    const [passwordForm, setPasswordForm] = useState({

        newPassword: '',

        confirmPassword: ''

    });

    const [showNewPassword, setShowNewPassword] = useState(false);

    const [showConfirmPassword, setShowConfirmPassword] = useState(false);



    // Image Management State

    const [selectedProfilePic, setSelectedProfilePic] = useState(null);

    const [selectedIdProof, setSelectedIdProof] = useState(null);

    const [profilePicPreview, setProfilePicPreview] = useState(null);

    const [idProofPreview, setIdProofPreview] = useState(null);

    const [showProfilePicModal, setShowProfilePicModal] = useState(false);

    const [showIdProofModal, setShowIdProofModal] = useState(false);

    // DB-stored paths

    const [profilePhotoPath, setProfilePhotoPath] = useState(user?.profile_photo || null);

    const [idProofPath, setIdProofPath] = useState(null);



    const buildUrl = (path) => {

        if (!path) return null;

        if (path.startsWith('http')) return path;

        return `http://localhost:5000/${path}`;

    };



    const ORGAN_TYPES = ['Heart', 'Kidney', 'Liver', 'Lungs', 'Pancreas', 'Cornea', 'Bone Marrow', 'Small Intestine', 'Skin Tissue'];



    const fetchVolunteers = useCallback(async () => {

        try {

            const res = await api.get('/elderly/my-volunteers');

            if (res.success) {

                setMyVolunteers(res.data);

                setTotalUnread(res.data.reduce((s, v) => s + (v.unread_count || 0), 0));

            }

        } catch (e) { console.error(e); }

    }, []);



    const fetchMyAmbulance = useCallback(async () => {

        try {

            const res = await api.get('/ambulance/connection/my-ambulance');

            if (res.success) setMyAmbulance(res.data);

        } catch (e) { console.error(e); }

    }, []);



    const fetchAmbulanceTripStatus = useCallback(async () => {

        try {

            const res = await api.get('/elderly/ambulance-trip-status');

            if (res.success) setAmbuTripStatus(res.data);

        } catch (e) { console.error(e); }

    }, []);



    const searchAmbulanceUsers = async () => {

        if (!ambuSearchDistrict) { alert('Please select a district'); return; }

        setAmbuSearchLoading(true);

        try {

            const params = new URLSearchParams({ district: ambuSearchDistrict });

            if (ambuSearchPlace.trim()) params.append('place', ambuSearchPlace.trim());

            const res = await api.get(`/ambulance/search?${params.toString()}`);

            if (res.success) setAmbuSearchResults(res.data);

        } catch (e) { console.error(e); }

        finally { setAmbuSearchLoading(false); }

    };



    const sendAmbulanceRequest = async (ambuUserId) => {

        try {

            const res = await api.post(`/ambulance/connection/request/${ambuUserId}`, {});

            if (res.success) {

                alert(res.message);

                fetchMyAmbulance();

                searchAmbulanceUsers();

            }

        } catch (e) {

            alert(e?.response?.data?.message || 'Request failed.');

        }

    };



    const unassignAmbulance = async () => {

        if (!window.confirm('Are you sure you want to remove your ambulance connection?')) return;

        try {

            const res = await api.delete('/ambulance/connection/unassign');

            if (res.success) { setMyAmbulance(null); alert(res.message); }

        } catch (e) { alert('Unassign failed.'); }

    };



    const fetchMyPrebookings = useCallback(async () => {

        try {

            const res = await api.get('/ambulance/my-prebookings');

            if (res.success) setMyPrebookings(res.data);

        } catch (e) { console.error(e); }

    }, []);



    const handlePrebookSubmit = async (e) => {

        e.preventDefault();

        if (!myAmbulance || myAmbulance.status !== 'active') {

            alert('You need an active ambulance connection to pre-book. Go to the Ambulance section and connect first.');

            return;

        }

        const required = ['name', 'contact_number', 'pickup_date', 'pickup_time', 'pickup_place', 'drop_place', 'drop_address'];

        for (const f of required) {

            if (!prebookForm[f]) { alert(`Please fill in: ${f.replace(/_/g, ' ')}`); return; }

        }

        if (!validateName(prebookForm.name)) {

            alert(NAME_ERROR_MESSAGE);

            return;

        }

        if (!validatePhone(prebookForm.contact_number)) {

            alert(PHONE_ERROR_MESSAGE);

            return;

        }

        setPrebookSubmitting(true);

        try {

            const res = await api.post('/ambulance/prebook', prebookForm);

            if (res.success) {

                alert(res.message);

                setPrebookForm({ name: '', contact_number: '', pickup_date: '', pickup_time: '', pickup_place: '', pickup_lat: null, pickup_lng: null, drop_place: '', drop_address: '', drop_lat: null, drop_lng: null, need: '' });

                setShowPrebookForm(false);

                fetchMyPrebookings();

            }

        } catch (e) {

            alert(e?.response?.data?.message || 'Pre-booking failed.');

        } finally {

            setPrebookSubmitting(false);

        }

    };



    const handleCancelPrebook = async (pbId) => {

        if (!window.confirm('Cancel this pre-booking?')) return;

        try {

            const res = await api.delete(`/ambulance/prebook/${pbId}/cancel`);

            if (res.success) { alert(res.message); fetchMyPrebookings(); }

        } catch (e) { alert(e?.response?.data?.message || 'Cancel failed.'); }

    };



    // Open a Leaflet map picker inline

    const openMapPicker = (type) => {

        setPickingMap(type);

        setTimeout(() => {

            if (!mapRef.current) return;

            if (leafletMap.current) { leafletMap.current.remove(); leafletMap.current = null; }

            const L = window.L;

            if (!L) { alert('Map library not loaded. Please check your internet connection.'); return; }

            const map = L.map(mapRef.current, { center: [10.8505, 76.2711], zoom: 8 });

            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '\u00a9 OpenStreetMap' }).addTo(map);

            map.on('click', async (e) => {

                const { lat, lng } = e.latlng;

                if (leafletMarker.current) leafletMarker.current.remove();

                leafletMarker.current = L.marker([lat, lng]).addTo(map);

                let place = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;

                try {

                    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);

                    const d = await r.json();

                    place = d.display_name || place;

                } catch (_) {}

                if (type === 'pickup') setPrebookForm(p => ({ ...p, pickup_lat: lat, pickup_lng: lng, pickup_place: place }));

                else setPrebookForm(p => ({ ...p, drop_lat: lat, drop_lng: lng, drop_address: place }));

            });

            leafletMap.current = map;

        }, 100);

    };



    const closeMapPicker = () => {

        if (leafletMap.current) { leafletMap.current.remove(); leafletMap.current = null; }

        setPickingMap(null);

    };



    const handleOrganSearch = async () => {

        setOrganSearchLoading(true);

        setOrganSearchDone(false);

        try {

            const params = new URLSearchParams();

            if (organSearchBloodGroup) params.append('blood_group', organSearchBloodGroup);

            if (organSearchOrganType) params.append('organ_type', organSearchOrganType);

            if (organSearchDistrict) params.append('district', organSearchDistrict);

            const res = await api.get('/hospital/inventory/organs/search?' + params.toString());

            if (res.success) setOrganSearchResults(res.data);

            else setOrganSearchResults([]);

        } catch { setOrganSearchResults([]); }

        finally { setOrganSearchLoading(false); setOrganSearchDone(true); }

    };



    const handleOrganRequest = async (organId) => {

        if (!window.confirm("Send a request for this organ to the hospital?")) return;

        setOrganRequestingId(organId);

        try {

            const res = await api.post('/hospital/inventory/organs/request', { organ_id: organId });

            alert(res.message || "Request sent!");

        } catch (err) {

            alert(err?.response?.data?.message || "Failed to send request.");

        } finally { setOrganRequestingId(null); }

    };



    const fetchMyOrganRequests = useCallback(async () => {

        try {

            const res = await api.get('/hospital/my-organ-requests');

            if (res.success) setMyOrganRequests(res.data);

        } catch (e) { console.error(e); }

    }, []);



    // Fetch initial data

    useEffect(() => {

        const fetchData = async () => {

            try {

                const [profRes, histRes, bloodReqRes] = await Promise.all([

                    api.get('/elderly/profile').catch(() => ({ success: false })),

                    api.get('/elderly/history').catch(() => ({ success: false })),

                    api.get('/auth/my-blood-requests').catch(() => ({ success: false }))

                ]);

                if (profRes.success) {

                    setProfile(profRes.data);

                    // Sync profileForm

                    setProfileForm({

                        fullName: profRes.data.name || user?.full_name || '',

                        phone: profRes.data.phone || user?.phone || '',

                        district: profRes.data.district || user?.district || '',

                        place: profRes.data.place || user?.place || '',

                        address: profRes.data.address || ''

                    });

                    if (profRes.data.profile_photo) setProfilePhotoPath(profRes.data.profile_photo);

                    if (profRes.data.id_proof_path) setIdProofPath(profRes.data.id_proof_path);

                }

                if (histRes.success) {

                    setHistory(histRes.data);

                    const active = histRes.data.find(h => h.status === 'pending' || h.status === 'active_assistance');

                    if (active) setActiveSOS(active);

                }

                if (bloodReqRes.success) setMyBloodRequests(bloodReqRes.data || []);

            } catch (err) {

                console.error('Dashboard error:', err);

            } finally {

                setLoading(false);

            }

        };

        fetchData();

        fetchVolunteers();

        fetchMyAmbulance();

        fetchMyPrebookings();

        fetchMyOrganRequests();

        const iv = setInterval(fetchVolunteers, 10000);

        const iv2 = setInterval(fetchMyAmbulance, 15000);

        const iv3 = setInterval(fetchMyOrganRequests, 20000);

        return () => { clearInterval(iv); clearInterval(iv2); clearInterval(iv3); };

    }, [fetchVolunteers, fetchMyAmbulance, fetchMyPrebookings, fetchMyOrganRequests]);



    // Poll ambulance trip status when there's an active SOS

    useEffect(() => {

        if (!activeSOS) { setAmbuTripStatus(null); return; }

        fetchAmbulanceTripStatus();

        const iv = setInterval(fetchAmbulanceTripStatus, 5000);

        return () => clearInterval(iv);

    }, [activeSOS, fetchAmbulanceTripStatus]);



    // Active SOS Polling / Location Sharing

    useEffect(() => {

        let locationInterval;

        let statusInterval;

        if (activeSOS) {

            locationInterval = setInterval(() => {

                if ('geolocation' in navigator) {

                    navigator.geolocation.getCurrentPosition(async (pos) => {

                        const locStr = `${pos.coords.latitude}, ${pos.coords.longitude}`;

                        await api.post('/elderly/location/share', { location: locStr });

                    });

                }

            }, 10000);



            statusInterval = setInterval(async () => {

                try {

                    const res = await api.get('/elderly/history');

                    if (res.success) {

                        const current = res.data.find(h => h._id === activeSOS._id);

                        if (current) {

                            setActiveSOS(current);

                            if (current.status === 'completed') {

                                setActiveSOS(null);

                                alert('Emergency assistance completed. You are safe now.');

                            }

                        }

                    }

                } catch (err) { console.error(err); }

            }, 5000);

        }

        return () => { clearInterval(locationInterval); clearInterval(statusInterval); };

    }, [activeSOS]);

    // Simulated SOS Progression
    useEffect(() => {
        let interval;
        if (activeSOS) {
            interval = setInterval(() => {
                setSimStage(prev => Math.min(prev + 1, 2)); // Max index 2 for 3 stages
            }, 5000);
        } else {
            setSimStage(0);
        }
        return () => clearInterval(interval);
    }, [!!activeSOS]);



    // ── Voice SOS Logic ───────────────────────────────────────────────────────

    useEffect(() => {

        if (!isVoiceActive || activeSection !== 'Dashboard' || activeSOS) {

            if (recognitionRef.current) {

                recognitionRef.current.stop();

                setIsListening(false);

            }

            return;

        }



        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

        if (!SpeechRecognition) {

            alert("Voice SOS is not supported in your browser. Please use Chrome or Safari.");

            setIsVoiceActive(false);

            return;

        }



        const recognition = new SpeechRecognition();

        recognition.continuous = true;

        recognition.interimResults = false;

        recognition.lang = 'en-US';



        recognition.onstart = () => {

            setIsListening(true);

        };



        recognition.onresult = (event) => {

            for (let i = event.resultIndex; i < event.results.length; ++i) {

                if (event.results[i].isFinal) {

                    const transcript = event.results[i][0].transcript.toLowerCase().trim();

                    // Check for variations to be safe

                    if (transcript.includes('help sos') || transcript.includes('help s o s')) {

                        console.log("Voice SOS Triggered!");

                        handleSOSStart(); // Trigger the 3-second countdown

                    }

                }

            }

        };



        recognition.onerror = (event) => {

            console.error("Speech recognition error", event.error);

            if (event.error === 'not-allowed') {

                setIsVoiceActive(false);

                alert("Microphone access is required for Voice SOS.");

            }

        };



        recognition.onend = () => {

             // Restart automatically if still supposed to be active (browser suspends occasionally)

             if (isVoiceActive && activeSection === 'Dashboard' && !activeSOS) {

                recognition.start();

             } else {

                 setIsListening(false);

             }

        };



        try {

            recognition.start();

            recognitionRef.current = recognition;

        } catch (e) {

            console.error("Failed to start voice recognition", e);

        }



        return () => {

            if (recognitionRef.current) {

                recognitionRef.current.stop();

            }

        };

    }, [isVoiceActive, activeSection, activeSOS]);



    // ── SOS handlers ──────────────────────────────────────────────────────────

    const handleSOSStart = () => {

        if (activeSOS) return;

        setIsPressing(true);

        setPressProgress(0);

        let start = Date.now();

        pressInterval.current = setInterval(() => {

            let elapsed = Date.now() - start;

            setPressProgress(Math.min((elapsed / 3000) * 100, 100));

        }, 50);

        pressTimer.current = setTimeout(triggerSOS, 3000);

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

                if ('geolocation' in navigator) {

                    navigator.geolocation.getCurrentPosition(

                        pos => resolve(`${pos.coords.latitude}, ${pos.coords.longitude}`),

                        () => resolve('Manual Location Check')

                    );

                } else resolve('Manual Location Check');

            });

            const res = await api.post('/elderly/sos', { location: locRes });

            if (res.success) {

                const histRes = await api.get('/elderly/history');

                if (histRes.success) {

                    setHistory(histRes.data);

                    const active = histRes.data.find(h => h.status === 'pending' || h.status === 'active_assistance');

                    if (active) setActiveSOS(active);
                    setSimStage(0);
                }
            }
        } catch (err) {
            alert('SOS Trigger Failed. Please call family directly.');
        }
    };



    const handleProfileInputChange = (e) => {

        const { name, value } = e.target;

        let processedValue = value;

        const newErrors = { ...realTimeErrors };



        if (name === 'fullName') {

            processedValue = sanitizeName(value);

            if (processedValue.length > 0 && !validateName(processedValue)) newErrors.fullName = NAME_ERROR_MESSAGE;

            else delete newErrors.fullName;

        } else if (name === 'phone') {

            processedValue = sanitizePhone(value);

            if (processedValue.length > 0 && processedValue.length !== 10) newErrors.phone = "Phone number must be exactly 10 digits";

            else delete newErrors.phone;

        }



        setRealTimeErrors(newErrors);

        setProfileForm({ ...profileForm, [name]: processedValue });

    };



    const handleMainProfileUpdate = async () => {

        if (!validateName(profileForm.fullName)) {

            alert(NAME_ERROR_MESSAGE);

            return;

        }

        if (!validatePhone(profileForm.phone)) {

            alert(PHONE_ERROR_MESSAGE);

            return;

        }

        

        try {

            const payload = {

                name: sanitizeName(profileForm.fullName),

                phone: sanitizePhone(profileForm.phone),

                district: profileForm.district,

                place: profileForm.place,

                address: profileForm.address

            };

            const res = await api.put('/elderly/profile', payload);

            if (res.success) {

                alert("Profile updated successfully!");

                updateUser({

                    full_name: profileForm.fullName,

                    district: profileForm.district,

                    place: profileForm.place

                });

                // Sync medical profile user parts

                if (profile) {

                    setProfile({ ...profile, full_name: profileForm.fullName, phone: profileForm.phone });

                }

            }

        } catch (e) {

            console.error(e);

            alert("Failed to update profile.");

        }

    };



    const handlePasswordUpdate = async () => {

        if (passwordForm.newPassword !== passwordForm.confirmPassword) {

            alert("Passwords do not match");

            return;

        }

        try {

            const res = await api.put('/auth/change-password', { password: passwordForm.newPassword });

            if (res.success) {

                alert("Password updated!");

                setPasswordForm({ newPassword: '', confirmPassword: '' });

            }

        } catch (e) {

            console.error(e);

            alert("Failed to update password.");

        }

    };



    // Image Management Functions

    const handleProfilePicChange = (e) => {

        const file = e.target.files[0];

        if (!file) return;

        const validTypes = ['image/jpeg', 'image/jpg', 'image/png'];

        if (!validTypes.includes(file.type)) {

            alert('Please select a valid image file (JPG, JPEG, or PNG)');

            return;

        }

        if (file.size > 5 * 1024 * 1024) {

            alert('File size must be less than 5MB');

            return;

        }

        setSelectedProfilePic(file);

        setProfilePicPreview(URL.createObjectURL(file));

    };



    const handleIdProofChange = (e) => {

        const file = e.target.files[0];

        if (!file) return;

        const validTypes = ['image/jpeg', 'image/jpg', 'image/png'];

        if (!validTypes.includes(file.type)) {

            alert('Please select a valid image file (JPG, JPEG, or PNG)');

            return;

        }

        if (file.size > 5 * 1024 * 1024) {

            alert('File size must be less than 5MB');

            return;

        }

        setSelectedIdProof(file);

        setIdProofPreview(URL.createObjectURL(file));

    };



    const handleSaveProfilePic = async () => {

        if (!selectedProfilePic) {

            alert('Please select a new profile picture first');

            return;

        }

        try {

            const formData = new FormData();

            formData.append('profile_picture', selectedProfilePic);

            const res = await api.put('/elderly/update-profile-picture', formData, {

                headers: { 'Content-Type': 'multipart/form-data' }

            });

            if (res.success) {

                alert('Profile picture updated successfully!');

                updateUser({ profile_photo: res.data.profile_photo_path });

                setProfilePhotoPath(res.data.profile_photo_path);

                setSelectedProfilePic(null);

                setProfilePicPreview(null);

            }

        } catch (e) {

            console.error(e);

            alert('Failed to update profile picture');

        }

    };



    const handleSaveIdProof = async () => {

        if (!selectedIdProof) {

            alert('Please select a new ID proof first');

            return;

        }

        try {

            const formData = new FormData();

            formData.append('id_proof', selectedIdProof);

            const res = await api.put('/elderly/update-id-proof', formData, {

                headers: { 'Content-Type': 'multipart/form-data' }

            });

            if (res.success) {

                alert('ID proof updated successfully!');

                if (res.data?.id_proof_path) setIdProofPath(res.data.id_proof_path);

                setSelectedIdProof(null);

                setIdProofPreview(null);

            }

        } catch (e) {

            console.error(e);

            alert('Failed to update ID proof');

        }

    };



    const handleProfileUpdate = async (e, sectionName = 'Profile') => {

        if (e) e.preventDefault();

        try {

            const res = await api.put('/elderly/profile', profile);

            if (res.success) alert(`${sectionName} updated successfully!`);

        } catch (err) {

            alert('Update failed.');

        }

    };



    const addFamilyMember = () => {

        setProfile({ ...profile, family_members: [...(profile.family_members || []), { name: '', phone: '', relation: '' }] });

    };

    const removeFamilyMember = (i) => {

        const m = [...profile.family_members]; m.splice(i, 1);

        setProfile({ ...profile, family_members: m });

    };

    const updateFamilyMember = (i, field, value) => {

        const m = [...profile.family_members];

        let processedValue = value;

        if (field === 'name') processedValue = sanitizeName(value);

        if (field === 'phone') processedValue = sanitizePhone(value);

        m[i][field] = processedValue;

        setProfile({ ...profile, family_members: m });

    };



    const handleRequestInputChange = (e, field) => {

        const { value } = e.target;

        let processedValue = value;

        const newErrors = { ...realTimeErrors };



        if (field === 'name') {

            processedValue = sanitizeName(value);

            if (processedValue.length > 0 && !validateName(processedValue)) newErrors.requestName = NAME_ERROR_MESSAGE;

            else delete newErrors.requestName;

        } else if (field === 'phone') {

            processedValue = sanitizePhone(value);

            if (processedValue.length > 0 && processedValue.length !== 10) newErrors.requestPhone = "Phone number must be exactly 10 digits";

            else delete newErrors.requestPhone;

        }



        setRealTimeErrors(newErrors);

        setRequestForm({ ...requestForm, [field]: processedValue });

    };



    const handleRequestSubmit = async () => {

        if (!requestForm.name || !requestForm.phone || !requestForm.bloodGroup || !requestForm.address || !requestForm.place || !requestForm.district) {

            alert("Please fill all required fields");

            return;

        }

        if (!validateName(requestForm.name)) {

            alert(NAME_ERROR_MESSAGE);

            return;

        }

        if (!validatePhone(requestForm.phone)) {

            alert(PHONE_ERROR_MESSAGE);

            return;

        }

        try {

            const payload = {

                name: requestForm.name,

                phone: requestForm.phone,

                bloodGroup: requestForm.bloodGroup,

                units: requestForm.units,

                urgency: requestForm.urgency,

                hospital: `${requestForm.address}, ${requestForm.place}, ${requestForm.district}`,

                district: requestForm.district

            };

            const res = await api.post('/auth/request-blood', payload);

            if (res.success) {

                alert("Blood request submitted successfully!");

                setRequestForm({

                    name: '', phone: '', address: '', place: '', district: '', bloodGroup: '', units: '', urgency: 'Normal'

                });

                setActiveSection('My Blood Requests');

                // Fetch to update requests

                const bloodReqRes = await api.get('/auth/my-blood-requests').catch(() => ({ success: false }));

                if (bloodReqRes.success) setMyBloodRequests(bloodReqRes.data || []);

            }

        } catch (e) {

            console.error(e);

            alert("Failed to submit blood request.");

        }

    };



    // ── RENDERS ───────────────────────────────────────────────────────────────



    // ── PRE-BOOK AMBULANCE ────────────────────────────────────────────────────

    const renderPreBookAmbulance = () => {

        const statusColor = (s) => {

            if (s === 'Confirmed') return { bg: '#dcfce7', color: '#16a34a' };

            if (s === 'Declined') return { bg: '#fee2e2', color: '#dc2626' };

            if (s === 'Completed') return { bg: '#dbeafe', color: '#1d4ed8' };

            return { bg: '#fef9c3', color: '#a16207' };

        };



        const canBook = myAmbulance && myAmbulance.status === 'active';



        return (

            <div className="animate-fade-in">

                <div className="eld-section-header" style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>

                    <CalendarClock size={22} style={{ color: '#ea580c' }} />

                    <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#1e293b', margin: 0 }}>Pre-book Ambulance</h2>

                </div>



                {/* Connected ambulance strip */}

                {myAmbulance ? (

                    <div style={{ background: canBook ? 'linear-gradient(135deg,#f0fdf4,#dcfce7)' : 'linear-gradient(135deg,#fff7ed,#fef3c7)', border: `1.5px solid ${canBook ? '#86efac' : '#fcd34d'}`, borderRadius: 14, padding: '14px 18px', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 14 }}>

                        <Siren size={22} style={{ color: canBook ? '#16a34a' : '#d97706', flexShrink: 0 }} />

                        <div style={{ flex: 1 }}>

                            <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{myAmbulance.name}</div>

                            <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{myAmbulance.place}, {myAmbulance.district}</div>

                        </div>

                        <span style={{ fontSize: '0.7rem', fontWeight: 800, padding: '3px 10px', borderRadius: 20, background: canBook ? '#dcfce7' : '#fef3c7', color: canBook ? '#16a34a' : '#b45309' }}>

                            {canBook ? 'CONNECTED' : 'PENDING'}

                        </span>

                    </div>

                ) : (

                    <div style={{ background: '#fff1f2', border: '1.5px solid #fecdd3', borderRadius: 14, padding: '16px 20px', marginBottom: 20, display: 'flex', gap: 12, alignItems: 'center' }}>

                        <Siren size={20} style={{ color: '#e11d48', flexShrink: 0 }} />

                        <div>

                            <div style={{ fontWeight: 700, color: '#be123c', fontSize: '0.9rem' }}>No ambulance assigned</div>

                            <div style={{ fontSize: '0.78rem', color: '#64748b' }}>Go to the <strong>Ambulance</strong> section to find and connect with a driver first.</div>

                        </div>

                        <button className="eld-action-btn" style={{ marginLeft: 'auto', background: '#e11d48', color: '#fff', border: 'none', borderRadius: 8, padding: '7px 14px', fontWeight: 700, cursor: 'pointer', fontSize: '0.8rem', flexShrink: 0 }}

                            onClick={() => setActiveSection('Ambulance')}>

                            Go to Ambulance

                        </button>

                    </div>

                )}



                {/* New Booking Button */}

                {!showPrebookForm && (

                    <button

                        onClick={() => setShowPrebookForm(true)}

                        disabled={!canBook}

                        style={{ display: 'flex', alignItems: 'center', gap: 8, background: canBook ? '#ea580c' : '#f1f5f9', color: canBook ? '#fff' : '#94a3b8', border: 'none', borderRadius: 10, padding: '10px 22px', fontWeight: 700, fontSize: '0.9rem', cursor: canBook ? 'pointer' : 'not-allowed', marginBottom: 24, transition: 'all .2s' }}>

                        <Plus size={18} /> New Pre-booking

                    </button>

                )}



                {/* Booking Form */}

                {showPrebookForm && (

                    <div style={{ background: '#fff', borderRadius: 16, border: '1.5px solid #e2e8f0', boxShadow: '0 4px 20px rgba(0,0,0,.06)', marginBottom: 28, overflow: 'hidden' }}>

                        <div style={{ background: 'linear-gradient(135deg,#ea580c,#f97316)', padding: '16px 22px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>

                            <span style={{ fontWeight: 800, color: '#fff', fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 8 }}>

                                <CalendarClock size={18} /> New Ambulance Pre-booking

                            </span>

                            <button onClick={() => { setShowPrebookForm(false); closeMapPicker(); }} style={{ background: 'rgba(255,255,255,.2)', border: 'none', borderRadius: 6, color: '#fff', cursor: 'pointer', padding: '4px 8px' }}>

                                <X size={16} />

                            </button>

                        </div>

                        <form onSubmit={handlePrebookSubmit} style={{ padding: '22px' }}>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 20px' }}>



                                {/* Name */}

                                <div>

                                    <label style={lbl}>Full Name *</label>

                                    <input style={inp} placeholder="Patient / booker name" value={prebookForm.name}

                                        name="name"

                                        onChange={handlePrebookInputChange} required />

                                    {realTimeErrors.prebookName && <p style={{ color: 'red', fontSize: '0.75rem', marginTop: '4px' }}>{realTimeErrors.prebookName}</p>}

                                </div>



                                {/* Contact */}

                                <div>

                                    <label style={lbl}>Contact Number *</label>

                                    <input style={inp} placeholder="+91 XXXXXXXXXX" value={prebookForm.contact_number}

                                        onChange={e => setPrebookForm(p => ({ ...p, contact_number: e.target.value }))} required />

                                </div>



                                {/* Date */}

                                <div>

                                    <label style={lbl}>Pickup Date *</label>

                                    <input style={inp} type="date" value={prebookForm.pickup_date}

                                        min={new Date().toISOString().split('T')[0]}

                                        onChange={e => setPrebookForm(p => ({ ...p, pickup_date: e.target.value }))} required />

                                </div>



                                {/* Time */}

                                <div>

                                    <label style={lbl}>Pickup Time *</label>

                                    <input style={inp} type="time" value={prebookForm.pickup_time}

                                        onChange={e => setPrebookForm(p => ({ ...p, pickup_time: e.target.value }))} required />

                                </div>

                            </div>



                            {/* Pickup Point */}

                            <div style={{ marginTop: 16 }}>

                                <label style={lbl}>Pickup Point *</label>

                                <div style={{ display: 'flex', gap: 8 }}>

                                    <input style={{ ...inp, flex: 1 }} placeholder="Pickup location (select on map or type)"

                                        value={prebookForm.pickup_place}

                                        onChange={e => setPrebookForm(p => ({ ...p, pickup_place: e.target.value }))} required />

                                    <button type="button"

                                        onClick={() => pickingMap === 'pickup' ? closeMapPicker() : openMapPicker('pickup')}

                                        style={{ background: pickingMap === 'pickup' ? '#1d4ed8' : '#eff6ff', color: pickingMap === 'pickup' ? '#fff' : '#1d4ed8', border: '1.5px solid #bfdbfe', borderRadius: 8, padding: '0 12px', cursor: 'pointer', fontWeight: 700, fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' }}>

                                        <MapPin size={14} /> {pickingMap === 'pickup' ? 'Close Map' : 'Pin on Map'}

                                    </button>

                                </div>

                                {prebookForm.pickup_lat && (

                                    <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: 4 }}>

                                        📍 {prebookForm.pickup_lat.toFixed(5)}, {prebookForm.pickup_lng.toFixed(5)}

                                    </div>

                                )}

                            </div>



                            {/* Map for pickup */}

                            {pickingMap === 'pickup' && (

                                <div style={{ marginTop: 10, borderRadius: 12, overflow: 'hidden', border: '1.5px solid #bfdbfe' }}>

                                    <div style={{ background: '#eff6ff', padding: '6px 12px', fontSize: '0.75rem', fontWeight: 700, color: '#1d4ed8' }}>

                                        🗺️ Click on the map to select pickup point

                                    </div>

                                    <div ref={mapRef} style={{ height: 280, width: '100%' }} />

                                </div>

                            )}



                            {/* Drop Point */}

                            <div style={{ marginTop: 16 }}>

                                <label style={lbl}>Drop - Place / Hospital *</label>

                                <input style={inp} placeholder="City / area / hospital name"

                                    value={prebookForm.drop_place}

                                    onChange={e => setPrebookForm(p => ({ ...p, drop_place: e.target.value }))} required />

                            </div>



                            <div style={{ marginTop: 12 }}>

                                <label style={lbl}>Drop - Full Address *</label>

                                <div style={{ display: 'flex', gap: 8 }}>

                                    <input style={{ ...inp, flex: 1 }} placeholder="Full drop address (select on map or type)"

                                        value={prebookForm.drop_address}

                                        onChange={e => setPrebookForm(p => ({ ...p, drop_address: e.target.value }))} required />

                                    <button type="button"

                                        onClick={() => pickingMap === 'drop' ? closeMapPicker() : openMapPicker('drop')}

                                        style={{ background: pickingMap === 'drop' ? '#1d4ed8' : '#eff6ff', color: pickingMap === 'drop' ? '#fff' : '#1d4ed8', border: '1.5px solid #bfdbfe', borderRadius: 8, padding: '0 12px', cursor: 'pointer', fontWeight: 700, fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' }}>

                                        <MapPin size={14} /> {pickingMap === 'drop' ? 'Close Map' : 'Pin on Map'}

                                    </button>

                                </div>

                                {prebookForm.drop_lat && (

                                    <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: 4 }}>

                                        📍 {prebookForm.drop_lat.toFixed(5)}, {prebookForm.drop_lng.toFixed(5)}

                                    </div>

                                )}

                            </div>



                            {/* Map for drop */}

                            {pickingMap === 'drop' && (

                                <div style={{ marginTop: 10, borderRadius: 12, overflow: 'hidden', border: '1.5px solid #bfdbfe' }}>

                                    <div style={{ background: '#eff6ff', padding: '6px 12px', fontSize: '0.75rem', fontWeight: 700, color: '#1d4ed8' }}>

                                        🗺️ Click on the map to select drop point

                                    </div>

                                    <div ref={mapRef} style={{ height: 280, width: '100%' }} />

                                </div>

                            )}



                            {/* Need (Optional) */}

                            <div style={{ marginTop: 16 }}>

                                <label style={lbl}>Reason / Need (Optional)</label>

                                <textarea style={{ ...inp, minHeight: 70, resize: 'vertical' }}

                                    placeholder="e.g. Hospital check-up, dialysis, follow-up visit..."

                                    value={prebookForm.need}

                                    onChange={e => setPrebookForm(p => ({ ...p, need: e.target.value }))} />

                            </div>



                            <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>

                                <button type="submit" disabled={prebookSubmitting}

                                    style={{ flex: 1, background: '#ea580c', color: '#fff', border: 'none', borderRadius: 10, padding: '12px', fontWeight: 800, fontSize: '0.9rem', cursor: prebookSubmitting ? 'not-allowed' : 'pointer', opacity: prebookSubmitting ? 0.7 : 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7 }}>

                                    <CalendarClock size={16} /> {prebookSubmitting ? 'Booking...' : 'Confirm Pre-booking'}

                                </button>

                                <button type="button" onClick={() => { setShowPrebookForm(false); closeMapPicker(); }}

                                    style={{ background: '#f1f5f9', color: '#64748b', border: '1.5px solid #e2e8f0', borderRadius: 10, padding: '12px 20px', fontWeight: 700, cursor: 'pointer' }}>

                                    Cancel

                                </button>

                            </div>

                        </form>

                    </div>

                )}



                {/* My Bookings */}

                <h3 style={{ fontWeight: 700, fontSize: '1rem', color: '#1e293b', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 7 }}>

                    <BookMarked size={16} style={{ color: '#ea580c' }} /> My Pre-bookings

                </h3>

                {myPrebookings.length === 0 ? (

                    <div style={{ background: '#f8fafc', borderRadius: 14, border: '1.5px dashed #e2e8f0', padding: '32px 20px', textAlign: 'center', color: '#94a3b8' }}>

                        <CalendarClock size={40} style={{ opacity: 0.3, marginBottom: 10 }} />

                        <div style={{ fontWeight: 600 }}>No pre-bookings yet</div>

                        <div style={{ fontSize: '0.8rem', marginTop: 4 }}>Create one above to pre-schedule ambulance service</div>

                    </div>

                ) : (

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

                        {myPrebookings.map(pb => {

                            const sc = statusColor(pb.status);

                            return (

                                <div key={pb._id} style={{ background: '#fff', borderRadius: 14, border: '1.5px solid #f0f4f8', boxShadow: '0 2px 10px rgba(0,0,0,.04)', overflow: 'hidden' }}>

                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 18px', background: '#f8fafc', borderBottom: '1px solid #f0f4f8' }}>

                                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>

                                            <Siren size={16} style={{ color: '#ea580c' }} />

                                            <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>{pb.ambulance_name}</span>

                                        </div>

                                        <span style={{ fontSize: '0.7rem', fontWeight: 800, padding: '3px 10px', borderRadius: 20, background: sc.bg, color: sc.color }}>

                                            {pb.status}

                                        </span>

                                    </div>

                                    <div style={{ padding: '14px 18px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 20px', fontSize: '0.82rem' }}>

                                        <div><span style={{ color: '#94a3b8', fontWeight: 600 }}>Booked for: </span>{pb.name}</div>

                                        <div><span style={{ color: '#94a3b8', fontWeight: 600 }}>Contact: </span>{pb.contact_number}</div>

                                        <div><span style={{ color: '#94a3b8', fontWeight: 600 }}>Date: </span>{pb.pickup_date}</div>

                                        <div><span style={{ color: '#94a3b8', fontWeight: 600 }}>Time: </span>{pb.pickup_time}</div>

                                        <div style={{ gridColumn: '1/-1' }}><span style={{ color: '#94a3b8', fontWeight: 600 }}>📍 Pickup: </span>{pb.pickup_place}</div>

                                        <div style={{ gridColumn: '1/-1' }}><span style={{ color: '#94a3b8', fontWeight: 600 }}>🏥 Drop: </span>{pb.drop_place} - {pb.drop_address}</div>

                                        {pb.need && <div style={{ gridColumn: '1/-1' }}><span style={{ color: '#94a3b8', fontWeight: 600 }}>Need: </span>{pb.need}</div>}

                                    </div>

                                    {(pb.status === 'Pending' || pb.status === 'Confirmed') && (

                                        <div style={{ padding: '0 18px 14px', display: 'flex', gap: 8 }}>

                                            {pb.ambulance_phone && (

                                                <a href={`tel:${pb.ambulance_phone}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#f0fdf4', color: '#16a34a', border: '1.5px solid #bbf7d0', borderRadius: 8, padding: '6px 12px', fontWeight: 700, fontSize: '0.78rem', textDecoration: 'none' }}>

                                                    <Phone size={13} /> Call Driver

                                                </a>

                                            )}

                                            <button onClick={() => handleCancelPrebook(pb._id)}

                                                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#fff1f2', color: '#e11d48', border: '1.5px solid #fecdd3', borderRadius: 8, padding: '6px 12px', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer' }}>

                                                <Trash2 size={13} /> Cancel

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



    // shared inline styles for form

    const lbl = { display: 'block', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.04em', color: '#64748b', marginBottom: 5 };

    const inp = { width: '100%', padding: '9px 12px', border: '1.5px solid #e2e8f0', borderRadius: 9, background: '#f8fafc', fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit', color: '#1e293b', boxSizing: 'border-box' };



    const renderAlertFlow = () => {
        if (!activeSOS) return null;
        const stages = [
            { id: 'volunteer', label: 'Nearby Volunteer Alerted', icon: CheckCircle },
            { id: 'ambulance', label: 'Ambulance Dispatch Phase', icon: Phone },
            { id: 'family', label: 'Family Notification Phase', icon: Heart }
        ];

        const backendIdx = stages.findIndex(s => s.id === activeSOS.stage);
        const currentIdx = Math.max(simStage, backendIdx === -1 ? 0 : backendIdx);

        return (
            <div className="eld-alert-flow">
                <div className="eld-alert-flow-title">
                    <ShieldAlert size={20} /> SOS Alert Active - Help is coming!
                </div>
                <div className="eld-alert-stages">
                    {stages.map((s, idx) => {
                        const done = idx <= currentIdx;
                        const isCurrent = idx === currentIdx;
                        const IconComp = done ? s.icon : Clock;
                        return (
                            <div key={s.id} className={`eld-alert-stage ${done ? 'done' : 'pending'} ${isCurrent ? 'current' : ''}`}>
                                <IconComp size={18} />
                                <span>{s.label}</span>
                                {isCurrent && <span className="eld-alert-stage-live">Live</span>}
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    };



    const renderDashboardOverview = () => {

        const completedCount = history.filter(h => h.status === 'completed').length;

        return (

            <div className="animate-fade-in">

                {/* Welcome */}

                <div style={{ textAlign: 'center', marginBottom: 24 }}>

                    <h1 style={{ fontSize: '2rem', fontWeight: 800, color: '#1e293b', marginBottom: 4 }}>

                        Welcome, {user?.full_name} 👋

                    </h1>

                    <p style={{ color: '#64748b', fontSize: '1rem' }}>

                        Your safety is our priority. Hold the button below for 3 seconds to send SOS.

                    </p>

                </div>



                {/* Stats */}

                <div className="eld-stats-row">

                    <div className="eld-stat-card">

                        <div className="eld-stat-icon red"><ShieldAlert size={22} /></div>

                        <div>

                            <div className="eld-stat-val">{history.length}</div>

                            <div className="eld-stat-sub">Total SOS Alerts</div>

                        </div>

                    </div>

                    <div className="eld-stat-card">

                        <div className="eld-stat-icon green"><CheckCircle size={22} /></div>

                        <div>

                            <div className="eld-stat-val">{completedCount}</div>

                            <div className="eld-stat-sub">Resolved</div>

                        </div>

                    </div>

                    <div className="eld-stat-card">

                        <div className="eld-stat-icon blue"><UserCheck size={22} /></div>

                        <div>

                            <div className="eld-stat-val">{myVolunteers.length}</div>

                            <div className="eld-stat-sub">My Volunteers</div>

                        </div>

                    </div>

                    <div className="eld-stat-card">

                        <div className="eld-stat-icon" style={{ background: '#fff7ed', color: '#ea580c' }}><Siren size={22} /></div>

                        <div>

                            <div className="eld-stat-val">{myAmbulance?.status === 'active' ? '✓' : myAmbulance?.status === 'pending' ? '...' : '-'}</div>

                            <div className="eld-stat-sub">Ambulance</div>

                        </div>

                    </div>

                </div>



                {/* SOS Button */}

                <div className="eld-sos-zone">

                    <div

                        className={`eld-sos-outer ${isPressing ? 'pressing' : ''} ${activeSOS ? 'active-alert' : ''}`}

                        onMouseDown={handleSOSStart}

                        onMouseUp={handleSOSEnd}

                        onMouseLeave={handleSOSEnd}

                        onTouchStart={handleSOSStart}

                        onTouchEnd={handleSOSEnd}

                    >

                        <div className="eld-sos-inner">

                            {activeSOS ? (

                                <span className="eld-sos-alert-label">Alert Sent</span>

                            ) : isPressing ? (

                                <span className="eld-sos-countdown">{Math.ceil(3 - (pressProgress / 100 * 3))}s</span>

                            ) : (

                                <span className="eld-sos-text">SOS</span>

                            )}

                            {isPressing && (

                                <svg className="eld-sos-svg" viewBox="0 0 100 100">

                                    <circle cx="50" cy="50" r="48" className="eld-sos-circle"

                                        style={{ strokeDashoffset: 301 - (301 * pressProgress / 100) }} />

                                </svg>

                            )}

                        </div>

                    </div>

                    <p className={`eld-sos-hint ${activeSOS ? 'live' : ''}`}>

                        {activeSOS ? '🔴 Emergency services have been notified. Stay calm.' : 'LONG PRESS (3 SECONDS) TO ACTIVATE'}

                    </p>

                </div>



                {/* Voice SOS Toggle Card */}

                {!activeSOS && (

                    <div style={{

                        background: isVoiceActive ? 'linear-gradient(135deg, #f0fdf4, #dcfce7)' : '#f8fafc',

                        border: `1.5px solid ${isVoiceActive ? '#86efac' : '#e2e8f0'}`,

                        borderRadius: 14,

                        padding: '16px 20px',

                        marginBottom: 24,

                        display: 'flex',

                        alignItems: 'center',

                        justifyContent: 'space-between',

                        gap: 16,

                        boxShadow: isVoiceActive ? '0 4px 14px rgba(22, 163, 74, 0.15)' : 'none',

                        transition: 'all 0.3s ease'

                    }}>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flex: 1 }}>

                            <div style={{

                                width: 42,

                                height: 42,

                                borderRadius: '50%',

                                background: isVoiceActive ? '#16a34a' : '#cbd5e1',

                                display: 'flex',

                                alignItems: 'center',

                                justifyContent: 'center',

                                color: '#fff',

                                flexShrink: 0,

                                position: 'relative'

                            }}>

                                <Shield size={20} />

                                {isListening && (

                                    <div style={{

                                        position: 'absolute',

                                        width: '100%',

                                        height: '100%',

                                        borderRadius: '50%',

                                        border: '2px solid #16a34a',

                                        animation: 'pulse 1.5s infinite',

                                    }}></div>

                                )}

                            </div>

                            <div>

                                <div style={{ fontWeight: 800, color: '#1e293b', fontSize: '0.95rem' }}>Guardian Voice SOS</div>

                                <div style={{ fontSize: '0.8rem', color: isVoiceActive ? '#15803d' : '#64748b', marginTop: 2 }}>

                                    {isVoiceActive ? (

                                        <span>Listening for <strong>"Help SOS"</strong>...</span>

                                    ) : (

                                        <span>Turn on for hands-free emergencies.</span>

                                    )}

                                </div>

                            </div>

                        </div>

                        <button

                            onClick={() => setIsVoiceActive(!isVoiceActive)}

                            style={{

                                background: isVoiceActive ? '#fff' : '#1d4ed8',

                                color: isVoiceActive ? '#16a34a' : '#fff',

                                border: isVoiceActive ? '1px solid #16a34a' : 'none',

                                borderRadius: 20,

                                padding: '6px 16px',

                                fontWeight: 700,

                                fontSize: '0.8rem',

                                cursor: 'pointer',

                                transition: 'all 0.2s'

                            }}

                        >

                            {isVoiceActive ? 'Disable' : 'Enable'}

                        </button>

                    </div>

                )}



                {renderAlertFlow()}



                {/* Ambulance SOS Trip Status (only when SOS is active & ambulance accepted) */}

                {activeSOS && myAmbulance?.status === 'active' && ambuTripStatus && (() => {

                    const stages = [

                        { key: 'Assigned', label: 'Accepted', icon: CheckCircle, color: '#3b82f6' },

                        { key: 'On the Way', label: 'En Route', icon: Navigation, color: '#f59e0b' },

                        { key: 'Reached', label: 'Reached', icon: MapPin, color: '#8b5cf6' },

                        { key: 'Completed', label: 'Completed', icon: CheckCircle, color: '#16a34a' },

                    ];

                    const stageIdx = stages.findIndex(s => s.key === ambuTripStatus.status);

                    return (

                        <div className="eld-ambu-trip-status">

                            <div className="eld-ambu-trip-title">

                                <Siren size={18} /> 🚑 Ambulance on the way - {ambuTripStatus.ambulance_name}

                            </div>

                            <div className="eld-ambu-trip-stages">

                                {stages.map((s, idx) => {

                                    const done = idx <= stageIdx;

                                    const isCurrent = idx === stageIdx;

                                    return (

                                        <div key={s.key} className={`eld-ambu-stage ${done ? 'done' : ''} ${isCurrent ? 'current' : ''}`}>

                                            <s.icon size={16} style={{ color: done ? s.color : '#cbd5e1' }} />

                                            <span>{s.label}</span>

                                            {isCurrent && <span className="eld-ambu-stage-live">Live</span>}

                                        </div>

                                    );

                                })}

                            </div>

                            {ambuTripStatus.ambulance_phone && (

                                <a href={`tel:${ambuTripStatus.ambulance_phone}`} className="eld-ambu-call-btn">

                                    <Phone size={14} /> Call Driver

                                </a>

                            )}

                        </div>

                    );

                })()}



                {/* Ambulance strip (connected, non-SOS) */}

                {myAmbulance && (

                    <div className="eld-volunteer-strip" style={{ background: 'linear-gradient(135deg, #fff7ed, #fef3c7)', borderColor: '#fb923c' }}>

                        <div className="eld-strip-label" style={{ color: '#ea580c' }}>

                            <Siren size={15} /> My Ambulance

                            {myAmbulance.status === 'pending' && (

                                <span style={{ marginLeft: 8, fontSize: '0.65rem', background: '#fef3c7', color: '#b45309', padding: '2px 8px', borderRadius: 20, fontWeight: 700 }}>PENDING</span>

                            )}

                            {myAmbulance.status === 'active' && (

                                <span style={{ marginLeft: 8, fontSize: '0.65rem', background: '#dcfce7', color: '#16a34a', padding: '2px 8px', borderRadius: 20, fontWeight: 700 }}>CONNECTED</span>

                            )}

                        </div>

                        <div className="eld-strip-card">

                            <div className="eld-strip-avatar" style={{ background: '#fff7ed', color: '#ea580c' }}><Siren size={18} /></div>

                            <div className="eld-strip-info">

                                <div className="eld-strip-name">{myAmbulance.name}</div>

                                <div className="eld-strip-place">{myAmbulance.place}, {myAmbulance.district}</div>

                            </div>

                            {myAmbulance.phone && <a href={`tel:${myAmbulance.phone}`} className="eld-strip-call"><Phone size={14} /></a>}

                            <button className="eld-strip-msg" style={{ background: '#fee2e2', color: '#dc2626' }} onClick={unassignAmbulance}>

                                <Link2Off size={14} />

                            </button>

                        </div>

                    </div>

                )}



                {/* Volunteer strip */}

                {myVolunteers.length > 0 && (

                    <div className="eld-volunteer-strip">

                        <div className="eld-strip-label">

                            <UserCheck size={15} /> Your Volunteer{myVolunteers.length > 1 ? 's' : ''}

                        </div>

                        {myVolunteers.map(v => (

                            <div key={v._id} className="eld-strip-card">

                                <div className="eld-strip-avatar">

                                    {v.profile_pic

                                        ? <img src={`${BASE_URL}/${v.profile_pic}`} alt={v.name} />

                                        : <User size={18} />

                                    }

                                </div>

                                <div className="eld-strip-info">

                                    <div className="eld-strip-name">{v.name}</div>

                                    <div className="eld-strip-place">{v.place}</div>

                                </div>

                                <a href={`tel:${v.phone}`} className="eld-strip-call"><Phone size={14} /></a>

                                <button className="eld-strip-msg" onClick={() => setChatVolunteer(v)}>

                                    <MessageSquare size={14} />

                                    {v.unread_count > 0 && <span className="eld-unread-dot">{v.unread_count}</span>}

                                </button>

                            </div>

                        ))}

                    </div>

                )}

            </div>

        );

    };



    const renderMyVolunteers = () => (

        <div className="animate-fade-in">

            <h2 className="section-title">My Volunteers</h2>

            {myVolunteers.length === 0 ? (

                <div className="card" style={{ textAlign: 'center', padding: '60px 30px' }}>

                    <UserCheck size={48} style={{ margin: '0 auto 16px', display: 'block', opacity: 0.2, color: '#64748b' }} />

                    <h3>No Volunteer Assigned Yet</h3>

                    <p style={{ color: '#94a3b8' }}>A nearby volunteer will be assigned when they accept your profile.</p>

                </div>

            ) : (

                <div className="eld-volunteer-grid">

                    {myVolunteers.map(v => {

                        const imgSrc = v.profile_pic ? `${BASE_URL}/${v.profile_pic}` : null;

                        return (

                            <div key={v._id} className="eld-volunteer-card">

                                <div className="eld-vol-card-top">

                                    <div className="eld-vol-avatar">

                                        {imgSrc ? <img src={imgSrc} alt={v.name} /> : <User size={28} />}

                                    </div>

                                    <div className="eld-vol-info">

                                        <div className="eld-vol-name">{v.name}</div>

                                        <div className="eld-vol-loc"><MapPin size={12} /> {v.place}, {v.district}</div>

                                        <div className="eld-vol-since">

                                            <Clock size={12} /> Assigned {v.accepted_at ? new Date(v.accepted_at).toLocaleDateString() : '-'}

                                        </div>

                                    </div>

                                </div>

                                <div className="eld-vol-actions">

                                    <a href={`tel:${v.phone}`} className="eld-vol-btn eld-btn-call">

                                        <Phone size={14} /> {v.phone}

                                    </a>

                                    <button className="eld-vol-btn eld-btn-msg" onClick={() => setChatVolunteer(v)}>

                                        <MessageSquare size={14} /> Message

                                        {v.unread_count > 0 && (

                                            <span className="eld-msg-badge">{v.unread_count}</span>

                                        )}

                                    </button>

                                </div>

                            </div>

                        );

                    })}

                </div>

            )}

        </div>

    );



    const renderMedical = () => (

        <div className="animate-fade-in">

            <h2 className="section-title">Medical Information</h2>

            <div className="eld-medical-wrap">

                <div className="eld-form-card">

                    <form onSubmit={(e) => handleProfileUpdate(e, 'Medical Profile')}>

                        <div className="eld-form-card-title safe">

                            <Activity size={18} /> Medical Profile

                        </div>

                        <div className="eld-form-group">

                            <label className="eld-form-label">Chronic Conditions</label>

                            <textarea

                                className="eld-form-textarea"

                                placeholder="E.g. Diabetes, Hypertension..."

                                value={profile?.chronic_conditions || ''}

                                onChange={e => setProfile({ ...profile, chronic_conditions: e.target.value })}

                            />

                        </div>

                        <div className="eld-form-group">

                            <label className="eld-form-label">Allergies</label>

                            <input

                                className="eld-form-input"

                                placeholder="E.g. Peanuts, Penicillin..."

                                value={profile?.allergies || ''}

                                onChange={e => setProfile({ ...profile, allergies: e.target.value })}

                            />

                        </div>

                        <div className="eld-form-group" style={{ marginBottom: 20 }}>

                            <label className="eld-form-label">Current Medications</label>

                            <textarea

                                className="eld-form-textarea"

                                placeholder="List your daily medicines..."

                                value={profile?.medicines || ''}

                                onChange={e => setProfile({ ...profile, medicines: e.target.value })}

                            />

                        </div>

                        <button type="submit" className="eld-save-btn" style={{ background: 'linear-gradient(135deg, #059669, #10b981)' }}>

                            Save Medical Profile

                        </button>

                    </form>

                </div>



                <div className="eld-form-card">

                    <form onSubmit={(e) => handleProfileUpdate(e, 'Family Contacts')}>

                        <div className="eld-form-card-title danger" style={{ justifyContent: 'space-between' }}>

                            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>

                                <Phone size={18} /> Family Contacts

                            </span>

                            <button type="button" className="eld-add-family-btn" onClick={addFamilyMember}>

                                <Plus size={14} /> Add Member

                            </button>

                        </div>

                        {(profile?.family_members || []).map((member, idx) => (

                            <div key={idx} className="eld-family-row">

                                {['name', 'phone', 'relation'].map(field => (

                                    <div key={field} className="eld-family-field">

                                        <label className="eld-family-label">{field}</label>

                                        <input

                                            className="eld-family-input"

                                            value={member[field]}

                                            onChange={e => updateFamilyMember(idx, field, e.target.value)}

                                        />

                                    </div>

                                ))}

                                <button type="button" className="eld-remove-btn" onClick={() => removeFamilyMember(idx)}>

                                    <Trash2 size={18} />

                                </button>

                            </div>

                        ))}

                        {(!profile?.family_members || profile.family_members.length === 0) && (

                            <p style={{ color: '#94a3b8', textAlign: 'center', fontStyle: 'italic', padding: '20px 0', margin: '0 0 10px' }}>

                                No family contacts saved. Please add at least one.

                            </p>

                        )}

                        <button type="submit" className="eld-save-btn" style={{ marginTop: 10 }}>

                            Save Family Contacts

                        </button>

                    </form>

                </div>

            </div>

        </div>

    );



    const renderHistory = () => (

        <div className="animate-fade-in">

            <h2 className="section-title">Emergency Log History</h2>

            <div className="eld-history-list">

                {history.map((h, idx) => {

                    const isCompleted = h.status === 'completed';

                    return (

                        <div key={idx} className="eld-history-item">

                            <div className="eld-history-left">

                                <div className={`eld-history-icon ${isCompleted ? 'completed' : 'active'}`}>

                                    <ShieldAlert size={22} />

                                </div>

                                <div>

                                    <div className="eld-history-title">{h.patient_name || 'Emergency SOS'}</div>

                                    <div className="eld-history-meta">

                                        <span><Clock size={13} /> {new Date(h.created_at).toLocaleString()}</span>

                                        <span><MapPin size={13} /> {h.location}</span>

                                    </div>

                                </div>

                            </div>

                            <div>

                                <span className={`eld-status-pill ${h.status}`}>{h.status}</span>

                            </div>

                        </div>

                    );

                })}

                {history.length === 0 && (

                    <div className="eld-history-empty">

                        <History size={52} />

                        <h3 style={{ marginBottom: '8px' }}>No recorded emergencies</h3>

                        <p>We are glad you haven't needed this feature yet.</p>

                    </div>

                )}

            </div>

        </div>

    );



    const renderAmbulanceSection = () => (

        <div className="animate-fade-in">

            <h2 className="section-title">My Ambulance</h2>



            {/* Connected Ambulance Card */}

            {myAmbulance ? (

                <div className="eld-ambu-connected-card">

                    <div className="eld-ambu-cc-header">

                        <div className="eld-ambu-cc-icon"><Siren size={28} /></div>

                        <div>

                            <div className="eld-ambu-cc-name">{myAmbulance.name}</div>

                            <div className="eld-ambu-cc-sub">{myAmbulance.place}, {myAmbulance.district}</div>

                            {myAmbulance.vehicle_number && <div className="eld-ambu-cc-vehicle">🚑 {myAmbulance.vehicle_number}</div>}

                        </div>

                        <div style={{ marginLeft: 'auto', textAlign: 'right' }}>

                            <div className={`eld-ambu-pill ${myAmbulance.status}`}>

                                {myAmbulance.status === 'active' ? '✓ Connected' : '⏳ Pending Acceptance'}

                            </div>

                        </div>

                    </div>

                    <div className="eld-ambu-cc-actions">

                        {myAmbulance.phone && (

                            <a href={`tel:${myAmbulance.phone}`} className="eld-vol-btn eld-btn-call">

                                <Phone size={14} /> {myAmbulance.phone}

                            </a>

                        )}

                        <button className="eld-vol-btn" style={{ background: '#fee2e2', color: '#dc2626', border: 'none', cursor: 'pointer' }} onClick={unassignAmbulance}>

                            <Link2Off size={14} /> Unassign

                        </button>

                    </div>

                    {myAmbulance.status === 'pending' && (

                        <p style={{ margin: '12px 0 0', fontSize: '0.82rem', color: '#b45309', background: '#fef3c7', padding: '8px 12px', borderRadius: 8 }}>

                            ⏳ Waiting for the ambulance driver to accept your connection request.

                        </p>

                    )}

                </div>

            ) : (

                <div className="card" style={{ textAlign: 'center', padding: '32px 20px', background: '#fff', borderRadius: 16, marginBottom: 24 }}>

                    <Siren size={44} style={{ color: '#fb923c', opacity: 0.4, display: 'block', margin: '0 auto 12px' }} />

                    <h3 style={{ color: '#64748b', marginBottom: 8 }}>No Ambulance Connected</h3>

                    <p style={{ color: '#94a3b8', fontSize: '0.88rem' }}>Search by district and place below to find and request an ambulance driver.</p>

                </div>

            )}



            {/* Search Panel */}

            {!myAmbulance && (

                <div className="eld-form-card">

                    <div className="eld-form-card-title" style={{ color: '#ea580c' }}>

                        <Search size={18} /> Find Ambulance by District

                    </div>

                    <div className="grid-2 gap-4" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>

                        <div className="eld-form-group" style={{ marginBottom: 0 }}>

                            <label className="eld-form-label">District</label>

                            <select

                                className="eld-form-input"

                                value={ambuSearchDistrict}

                                onChange={e => setAmbuSearchDistrict(e.target.value)}

                            >

                                <option value="">Select District</option>

                                {KERALA_DISTRICTS_LIST.map(d => <option key={d} value={d}>{d}</option>)}

                            </select>

                        </div>

                        <div className="eld-form-group" style={{ marginBottom: 0 }}>

                            <label className="eld-form-label">Place (optional)</label>

                            <input

                                className="eld-form-input"

                                placeholder="e.g. Kochi, Thrissur City..."

                                value={ambuSearchPlace}

                                onChange={e => setAmbuSearchPlace(e.target.value)}

                                onKeyDown={e => e.key === 'Enter' && searchAmbulanceUsers()}

                            />

                        </div>

                    </div>

                    <button

                        className="eld-save-btn"

                        style={{ background: 'linear-gradient(135deg, #ea580c, #f97316)', marginTop: 4 }}

                        onClick={searchAmbulanceUsers}

                        disabled={ambuSearchLoading}

                    >

                        <Search size={16} /> {ambuSearchLoading ? 'Searching...' : 'Search Ambulances'}

                    </button>

                </div>

            )}



            {/* Search Results */}

            {ambuSearchResults.length > 0 && (

                <div style={{ marginTop: 20 }}>

                    <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#334155', marginBottom: 12 }}>

                        Found {ambuSearchResults.length} Ambulance Unit{ambuSearchResults.length > 1 ? 's' : ''}

                    </h3>

                    <div className="eld-volunteer-grid">

                        {ambuSearchResults.map(ambu => (

                            <div key={ambu._id} className="eld-volunteer-card" style={{ borderLeft: '4px solid #fb923c' }}>

                                <div className="eld-vol-card-top">

                                    <div className="eld-vol-avatar" style={{ background: '#fff7ed', color: '#ea580c' }}>

                                        <Siren size={28} />

                                    </div>

                                    <div className="eld-vol-info">

                                        <div className="eld-vol-name">{ambu.name}</div>

                                        <div className="eld-vol-loc"><MapPin size={12} /> {ambu.place}, {ambu.district}</div>

                                        {ambu.vehicle_number && (

                                            <div className="eld-vol-since">🚑 {ambu.vehicle_number}</div>

                                        )}

                                    </div>

                                    <div style={{ marginLeft: 'auto' }}>

                                        <span style={{

                                            fontSize: '0.7rem', fontWeight: 700, padding: '3px 10px', borderRadius: 20,

                                            background: ambu.availability === 'Available' ? '#dcfce7' : '#fee2e2',

                                            color: ambu.availability === 'Available' ? '#15803d' : '#dc2626'

                                        }}>

                                            {ambu.availability}

                                        </span>

                                    </div>

                                </div>

                                <div className="eld-vol-actions">

                                    {ambu.is_connected ? (

                                        <button className="eld-vol-btn" style={{ background: '#f1f5f9', color: '#64748b', cursor: 'not-allowed', flex: 1 }} disabled>

                                            <Link2 size={14} /> Connected

                                        </button>

                                    ) : ambu.connection_status === 'pending' ? (

                                        <button className="eld-vol-btn" style={{ background: '#fef3c7', color: '#92400e', cursor: 'not-allowed', flex: 1 }} disabled>

                                            <Clock size={14} /> Request Sent

                                        </button>

                                    ) : (

                                        <button

                                            className="eld-vol-btn eld-btn-msg"

                                            style={{ flex: 1, background: 'linear-gradient(135deg, #ea580c, #f97316)', color: '#fff', border: 'none' }}

                                            onClick={() => sendAmbulanceRequest(ambu._id)}

                                            disabled={!!myAmbulance}

                                        >

                                            <Link2 size={14} /> Send Request

                                        </button>

                                    )}

                                </div>

                            </div>

                        ))}

                    </div>

                </div>

            )}



            {ambuSearchResults.length === 0 && ambuSearchDistrict && !ambuSearchLoading && (

                <div style={{ textAlign: 'center', padding: '40px 20px', color: '#94a3b8' }}>

                    <Siren size={42} style={{ opacity: 0.2, display: 'block', margin: '0 auto 12px' }} />

                    <p>No ambulance units found. Try a different district or place.</p>

                </div>

            )}

        </div>

    );



    const renderRequestBlood = () => (

        <div className="animate-fade-in" style={{ padding: '0 20px' }}>

            <h2 className="section-title">Request Blood Emergency</h2>

            <p className="text-gray-500 mb-8 max-w-2xl">Create a request if you or your family members need blood urgently.</p>

            <div className="eld-form-card">

                <div className="grid-2 gap-4">

                    <div className="eld-form-group">

                        <label className="eld-form-label">Patient Name *</label>

                        <input type="text" className={`eld-form-input ${realTimeErrors.requestName ? 'input-error' : ''}`} placeholder="Full name" value={requestForm.name} onChange={e => handleRequestInputChange(e, 'name')} />

                        {realTimeErrors.requestName && <p style={{ color: 'red', fontSize: '0.75rem', marginTop: '4px' }}>{realTimeErrors.requestName}</p>}

                    </div>

                    <div className="eld-form-group">

                        <label className="eld-form-label">Contact Number *</label>

                        <input type="tel" className={`eld-form-input ${realTimeErrors.requestPhone ? 'input-error' : ''}`} placeholder="Contact number" value={requestForm.phone} onChange={e => handleRequestInputChange(e, 'phone')} />

                        {realTimeErrors.requestPhone && <p style={{ color: 'red', fontSize: '0.75rem', marginTop: '4px' }}>{realTimeErrors.requestPhone}</p>}

                    </div>

                </div>



                <div className="eld-form-group">

                    <label className="eld-form-label">Address</label>

                    <textarea className="eld-form-textarea" placeholder="Full address" value={requestForm.address} onChange={e => setRequestForm({ ...requestForm, address: e.target.value })}></textarea>

                </div>



                <div className="grid-2 gap-4">

                    <div className="eld-form-group">

                        <label className="eld-form-label">Place</label>

                        <input type="text" className="eld-form-input" placeholder="Place / City" value={requestForm.place} onChange={e => setRequestForm({ ...requestForm, place: e.target.value })} />

                    </div>

                    <div className="eld-form-group">

                        <label className="eld-form-label">District</label>

                        <select className="eld-form-input" value={requestForm.district} onChange={e => setRequestForm({ ...requestForm, district: e.target.value })}>

                            <option value="">Select District</option>

                            {KERALA_DISTRICTS_LIST.map(d => <option key={d} value={d}>{d}</option>)}

                        </select>

                    </div>

                </div>



                <div className="grid-2 gap-4">

                    <div className="eld-form-group">

                        <label className="eld-form-label">Blood Type Required</label>

                        <select className="eld-form-input" value={requestForm.bloodGroup} onChange={e => setRequestForm({ ...requestForm, bloodGroup: e.target.value })}>

                            <option value="">Select Group</option>

                            {ALL_BLOOD_GROUPS.map(bg => <option key={bg} value={bg}>{bg}</option>)}

                        </select>

                    </div>

                    <div className="eld-form-group">

                        <label className="eld-form-label">Units Required</label>

                        <input type="number" className="eld-form-input" placeholder="Number of units" value={requestForm.units} onChange={e => setRequestForm({ ...requestForm, units: e.target.value })} />

                    </div>

                </div>



                <div className="eld-form-group">

                    <label className="eld-form-label">Urgency Level</label>

                    <div className="flex gap-4">

                        {['Normal', 'High', 'Critical'].map(lvl => (

                            <label key={lvl} className="flex items-center gap-2" style={{ cursor: 'pointer' }}>

                                <input type="radio" name="urgency" value={lvl} checked={requestForm.urgency === lvl} onChange={e => setRequestForm({ ...requestForm, urgency: e.target.value })} /> {lvl}

                            </label>

                        ))}

                    </div>

                </div>



                <button className="eld-save-btn" onClick={handleRequestSubmit}>Send Request</button>

            </div>

        </div>

    );



    const renderMyBloodRequests = () => (
        <div className="animate-fade-in" style={{ padding: '0 20px' }}>
            {/* Chat Panel Overlay */}
            {chatRequestId && (
                <BloodRequestChatPanel
                    requestId={chatRequestId}
                    currentUser={user}
                    onClose={() => setChatRequestId(null)}
                />
            )}
            <div className="flex-between mb-6" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>

                <div>

                    <h2 className="m-0 section-title" style={{ marginBottom: 4 }}>My Blood Requests</h2>

                    <p className="text-gray-500 m-0">Track the status of your blood requests.</p>

                </div>

            </div>



            {myBloodRequests.length === 0 ? (

                <div className="card text-center py-20" style={{ background: '#fff', borderRadius: 16, padding: '60px 20px', textAlign: 'center' }}>

                    <Heart size={48} className="text-gray-300 mx-auto mb-4" color="#cbd5e1" />

                    <h3 className="text-gray-400" color="#94a3b8">No requests made</h3>

                    <p className="text-gray-400 text-sm">You haven't requested any blood yet.</p>

                </div>

            ) : (

                <div className="grid gap-4" style={{ display: 'grid', gap: 16 }}>

                    {myBloodRequests.map(req => (

                        <div key={req._id} className="card flex-between" style={{ background: '#fff', padding: 20, borderRadius: 16, borderLeft: `4px solid ${req.status === 'Pending' ? '#f59e0b' : req.status === 'Accepted' ? '#10b981' : '#3b82f6'}`, display: 'flex', justifyContent: 'space-between' }}>

                            <div>

                                <h3 className="m-0 text-red-600" style={{ margin: 0, color: '#dc2626' }}>🩸 {req.blood_group} ({req.units || 1} units)</h3>

                                <p className="text-sm text-gray-500 mt-1" style={{ fontSize: 13, color: '#64748b', marginTop: 4, marginBottom: 0 }}>Hospital: <strong>{req.hospital_name || 'Pending Response'}</strong></p>

                                {(req.status === 'Accepted' || req.status === 'Completed') && req.hospital_phone && (

                                    <div style={{ marginTop: 8, padding: 8, background: '#f8fafc', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: 13, color: '#334155' }}>

                                        <p style={{ margin: '0 0 4px', fontWeight: 600 }}>📞 <a href={`tel:${req.hospital_phone}`} style={{ textDecoration: 'none', color: '#2563eb' }}>{req.hospital_phone}</a></p>

                                        {req.hospital_address && <p style={{ margin: 0, fontSize: 12 }}>📍 {req.hospital_address}</p>}

                                    </div>

                                )}

                                <p className="text-xs text-gray-400" style={{ fontSize: 12, color: '#94a3b8', margin: '8px 0 0' }}>Date: {req.created_at ? new Date(req.created_at).toLocaleDateString() : 'N/A'}</p>

                            </div>

                            <div className="text-right" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 10 }}>


                                <span style={{ padding: '4px 12px', borderRadius: '50px', fontSize: '12px', fontWeight: 'bold', background: req.status === 'Pending' ? '#fef3c7' : req.status === 'Accepted' ? '#d1fae5' : '#eff6ff', color: req.status === 'Pending' ? '#b45309' : req.status === 'Accepted' ? '#065f46' : '#1d4ed8' }}>

                                    {req.status}

                                </span>
                                {req.status === 'Accepted' && (
                                    <button
                                        onClick={() => setChatRequestId(req._id)}
                                        className="vol-action-btn vol-btn-msg"
                                        style={{ fontSize: '0.78rem', padding: '6px 12px' }}
                                    >
                                        💬 Chat & View Details
                                    </button>
                                )}

                            </div>

                        </div>

                    ))}

                </div>

            )}

        </div>

    );



    const renderOrganSearch = () => (

        <div className="section-content animate-fade-in" style={{ padding: '0 20px' }}>

            <div className="card" style={{ marginBottom: 24 }}>

                <h1 style={{ marginBottom: 4 }}>🫀 Organ Search</h1>

                <p style={{ color: '#64748b', marginBottom: 20 }}>Search available organs registered by hospitals. Filter by type, blood group, or district.</p>



                {/* Filters */}

                <div className="grid-2" style={{ gap: 16, marginBottom: 16 }}>

                    <div className="form-group">

                        <label style={{ fontWeight: 600 }}>Organ Type</label>

                        <select className="form-control" value={organSearchOrganType} onChange={e => setOrganSearchOrganType(e.target.value)}>

                            <option value="">All Organs</option>

                            {ORGAN_TYPES.map(o => <option key={o} value={o}>{o}</option>)}

                        </select>

                    </div>

                    <div className="form-group">

                        <label style={{ fontWeight: 600 }}>Blood Group</label>

                        <select className="form-control" value={organSearchBloodGroup} onChange={e => setOrganSearchBloodGroup(e.target.value)}>

                            <option value="">Any Blood Group</option>

                            {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map(bg => <option key={bg} value={bg}>{bg}</option>)}

                        </select>

                    </div>

                </div>

                <div className="form-group" style={{ marginBottom: 16 }}>

                    <label style={{ fontWeight: 600 }}>District</label>

                    <select className="form-control" value={organSearchDistrict} onChange={e => setOrganSearchDistrict(e.target.value)}>

                        <option value="">All Districts</option>

                        {KERALA_DISTRICTS_LIST.map(d => <option key={d} value={d}>{d}</option>)}

                    </select>

                </div>



                <button

                    className="primary-btn"

                    style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 28px', background: 'linear-gradient(135deg, #ec4899, #be185d)' }}

                    onClick={handleOrganSearch}

                    disabled={organSearchLoading}

                >

                    <Search size={18} />

                    {organSearchLoading ? 'Searching...' : 'Search Organs'}

                </button>

            </div>



            {/* Results */}

            {organSearchDone && (

                <div>

                    <p style={{ color: '#64748b', marginBottom: 16, fontWeight: 600 }}>

                        {organSearchResults.length === 0 ? 'No matching organs found.' : `${organSearchResults.length} matching organ(s) found:`}

                    </p>

                    {organSearchResults.map(organ => (

                        <div key={organ._id} className="card" style={{ marginBottom: 20, border: '1.5px solid #fce7f3', borderLeft: '5px solid #ec4899' }}>

                            {/* Header */}

                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>

                                <div>

                                    <h3 style={{ margin: 0, color: '#1e293b' }}>🫀 {(organ.organs || []).join(', ')}</h3>

                                    <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 13 }}>Added by: <strong>{organ.hospital_name || '-'}</strong></p>

                                </div>

                                <span style={{

                                    background: 'linear-gradient(135deg, #7c3aed, #6d28d9)',

                                    color: '#fff', padding: '4px 14px', borderRadius: 50,

                                    fontWeight: 700, fontSize: 14

                                }}>{organ.bloodGroup}</span>

                            </div>



                            {/* Details Grid */}

                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12, marginBottom: 16 }}>

                                {[

                                    { label: 'Donor Name', value: organ.fullName },

                                    { label: 'Blood Group', value: organ.bloodGroup },

                                    { label: 'District', value: organ.district },

                                    { label: 'Place', value: organ.place },

                                    { label: 'Age', value: organ.age },

                                    { label: 'Weight', value: organ.weight ? organ.weight + ' kg' : '-' },

                                    { label: 'Hospital Contact', value: organ.hospital_phone || '-' },

                                    { label: 'Hospital Email', value: organ.hospital_email || '-' },

                                    { label: 'Emergency Contact', value: organ.emergencyContactName ? `${organ.emergencyContactName} (${organ.emergencyContactPhone})` : '-' },

                                    { label: 'Added On', value: organ.created_at ? new Date(organ.created_at).toLocaleDateString() : '-' },

                                ].map(item => (

                                    <div key={item.label} style={{ background: '#f8fafc', borderRadius: 10, padding: '10px 14px', border: '1px solid #e2e8f0' }}>

                                        <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{item.label}</p>

                                        <p style={{ margin: '4px 0 0', fontSize: 13, fontWeight: 600, color: '#1e293b' }}>{item.value || '-'}</p>

                                    </div>

                                ))}

                            </div>



                            {/* Request Button */}

                            <button

                                className="primary-btn"

                                style={{

                                    background: organRequestingId === organ._id ? '#94a3b8' : 'linear-gradient(135deg, #ec4899, #be185d)',

                                    display: 'flex', alignItems: 'center', gap: 8, padding: '10px 22px'

                                }}

                                onClick={() => handleOrganRequest(organ._id)}

                                disabled={organRequestingId === organ._id}

                            >

                                <Heart size={16} />

                                {organRequestingId === organ._id ? 'Sending...' : 'Request This Organ'}

                            </button>

                        </div>

                    ))}

                </div>

            )}

        </div>

    );



    const renderAcceptedOrganDonation = () => (

        <div className="section-content animate-fade-in" style={{ padding: '0 20px' }}>

            <div className="card" style={{ marginBottom: 24, background: 'linear-gradient(135deg, #f0fdf4, #dcfce7)', border: '1.5px solid #bbf7d0' }}>

                <h1 style={{ margin: '0 0 4px', color: '#065f46' }}>❤️ My Organ Requests</h1>

                <p style={{ color: '#6b7280', margin: 0, fontSize: 14 }}>Track all your organ requests and their current status from the hospital.</p>

            </div>



            {myOrganRequests.length === 0 ? (

                <div className="card" style={{ textAlign: 'center', padding: 60 }}>

                    <Heart size={48} style={{ color: '#e2e8f0', marginBottom: 12 }} />

                    <h3 style={{ color: '#94a3b8' }}>No Organ Requests Yet</h3>

                    <p style={{ color: '#cbd5e1', fontSize: 14 }}>Search organs and send requests - they will appear here.</p>

                    <button className="primary-btn" style={{ margin: '16px auto 0', background: 'linear-gradient(135deg, #ec4899, #be185d)' }} onClick={() => setActiveSection('Organ Search')}>

                        🫀 Search Organs

                    </button>

                </div>

            ) : (

                <div style={{ display: 'grid', gap: 20 }}>

                    {myOrganRequests.map(req => {

                        const statusColor = req.status === 'Pending' ? '#f59e0b' : req.status === 'Accepted' ? '#10b981' : req.status === 'Completed' ? '#6366f1' : '#ef4444';

                        const statusBg = req.status === 'Pending' ? '#fef3c7' : req.status === 'Accepted' ? '#d1fae5' : req.status === 'Completed' ? '#ede9fe' : '#fee2e2';

                        const statusText = req.status === 'Pending' ? '#b45309' : req.status === 'Accepted' ? '#065f46' : req.status === 'Completed' ? '#4338ca' : '#b91c1c';

                        return (

                            <div key={req._id} className="card" style={{ borderLeft: `5px solid ${statusColor}` }}>

                                {/* Header */}

                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, marginBottom: 18 }}>

                                    <div>

                                        <h3 style={{ margin: 0 }}>🫀 {(req.organs_requested || []).join(', ') || '-'}</h3>

                                        <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 13 }}>Donor: <strong>{req.organ_donor_name || '-'}</strong> · Blood: <strong>{req.organ_blood_group || '-'}</strong></p>

                                        <p style={{ margin: '2px 0 0', color: '#94a3b8', fontSize: 12 }}>Requested: {req.created_at ? new Date(req.created_at).toLocaleString() : '-'}</p>

                                    </div>

                                    <span style={{ padding: '5px 16px', borderRadius: 50, fontWeight: 700, fontSize: 13, background: statusBg, color: statusText }}>

                                        {req.status}

                                    </span>
                                {req.status === 'Accepted' && (
                                    <button
                                        onClick={() => setChatRequestId(req._id)}
                                        className="vol-action-btn vol-btn-msg"
                                        style={{ fontSize: '0.78rem', padding: '6px 12px' }}
                                    >
                                        💬 Chat & View Details
                                    </button>
                                )}

                                </div>



                                {/* Two panels: Organ Info + Hospital Info */}

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: req.status === 'Completed' ? 16 : 0 }}>

                                    {/* Organ Details */}

                                    <div style={{ background: '#faf5ff', borderRadius: 12, padding: 14, border: '1px solid #e9d5ff' }}>

                                        <p style={{ margin: '0 0 10px', fontWeight: 700, color: '#6d28d9', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.05em' }}>🫀 Organ Info</p>

                                        {[

                                            { label: 'Organs', value: (req.organs_requested || []).join(', ') },

                                            { label: 'Donor Name', value: req.organ_donor_name },

                                            { label: 'Blood Group', value: req.organ_blood_group },

                                            { label: 'District', value: req.organ_district },

                                            { label: 'Place', value: req.organ_place },

                                            { label: 'Emergency Contact', value: req.organ_emergency_contact ? `${req.organ_emergency_contact} (${req.organ_emergency_phone})` : '-' },

                                        ].map(item => (

                                            <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f3e8ff', paddingBottom: 4, marginBottom: 4 }}>

                                                <span style={{ fontSize: 11, color: '#9f75e0', fontWeight: 600 }}>{item.label}</span>

                                                <span style={{ fontSize: 12, color: '#3b0764', fontWeight: 600, textAlign: 'right', maxWidth: '55%' }}>{item.value || '-'}</span>

                                            </div>

                                        ))}

                                    </div>



                                    {/* Hospital Details */}

                                    <div style={{ background: '#f0fdf4', borderRadius: 12, padding: 14, border: '1px solid #bbf7d0' }}>

                                        <p style={{ margin: '0 0 10px', fontWeight: 700, color: '#166534', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.05em' }}>🏥 Hospital Info</p>

                                        {[

                                            { label: 'Hospital', value: req.hospital_name_full || req.hospital_name },

                                            { label: 'Phone', value: req.hospital_phone },

                                            { label: 'Email', value: req.hospital_email },

                                            { label: 'District', value: req.hospital_district },

                                            { label: 'Address', value: req.hospital_address },

                                        ].map(item => (

                                            <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #dcfce7', paddingBottom: 4, marginBottom: 4 }}>

                                                <span style={{ fontSize: 11, color: '#4ade80', fontWeight: 600 }}>{item.label}</span>

                                                <span style={{ fontSize: 12, color: '#14532d', fontWeight: 600, textAlign: 'right', maxWidth: '55%' }}>{item.value || '-'}</span>

                                            </div>

                                        ))}

                                    </div>

                                </div>



                                {/* Completion info if Done */}

                                {req.status === 'Completed' && req.completed_at && (

                                    <div style={{ marginTop: 12, background: '#ede9fe', borderRadius: 10, padding: '10px 16px', border: '1px solid #c4b5fd', display: 'flex', alignItems: 'center', gap: 10 }}>

                                        <CheckCircle2 size={18} style={{ color: '#7c3aed', flexShrink: 0 }} />

                                        <p style={{ margin: 0, color: '#4c1d95', fontSize: 13, fontWeight: 600 }}>

                                            Donation completed on <strong>{new Date(req.completed_at).toLocaleString()}</strong>

                                        </p>

                                    </div>

                                )}



                                {/* Tip for Accepted status */}

                                {req.status === 'Accepted' && (

                                    <div style={{ marginTop: 12, background: '#d1fae5', borderRadius: 10, padding: '10px 16px', border: '1px solid #6ee7b7' }}>

                                        <p style={{ margin: 0, color: '#065f46', fontSize: 13, fontWeight: 600 }}>

                                            ✅ Your request has been <strong>Accepted</strong>! Please contact the hospital using the details above to proceed.

                                        </p>

                                    </div>

                                )}

                            </div>

                        );

                    })}

                </div>

            )}

        </div>

    );



    const renderProfile = () => (

        <div className="section-content animate-fade-in py-6">

            <div style={{ maxWidth: 900, margin: '0 auto' }}>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 }}>

                    <div>

                        <h1 style={{ margin: 0, fontSize: '1.6rem', fontWeight: 900, color: '#1e293b' }}>My Profile</h1>

                        <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: '0.875rem' }}>View your personal details, photo, and documents</p>

                    </div>

                    <button

                        onClick={() => setActiveSection('Settings')}

                        style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#dc2626', color: '#fff', border: 'none', borderRadius: 10, padding: '10px 20px', fontWeight: 700, fontSize: '0.875rem', cursor: 'pointer' }}

                    >

                        <Settings size={16} /> Edit in Settings

                    </button>

                </div>



                <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 24 }}>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

                        <div className="card" style={{ textAlign: 'center', padding: '24px 20px' }}>

                            <div style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', color: '#94a3b8', marginBottom: 16 }}>Profile Photo</div>

                            <div style={{ width: 100, height: 100, borderRadius: '50%', margin: '0 auto 16px', overflow: 'hidden', background: 'linear-gradient(135deg, #dc2626, #b91c1c)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>

                                {profilePhotoPath ? (

                                    <img

                                        src={buildUrl(profilePhotoPath)}

                                        alt="Profile"

                                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}

                                    />

                                ) : (

                                    <span style={{ color: '#fff', fontWeight: 900, fontSize: '2rem' }}>

                                        {user?.full_name ? user.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() : 'E'}

                                    </span>

                                )}

                            </div>

                            <div style={{ fontWeight: 700, fontSize: '1rem', color: '#1e293b' }}>{user?.full_name || 'Elderly'}</div>

                            <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: 4 }}>{user?.email}</div>

                            {profilePhotoPath && (

                                <button onClick={() => setShowProfilePicModal(true)}

                                    style={{ marginTop: 12, display: 'inline-flex', alignItems: 'center', gap: 5, background: '#eff6ff', color: '#2563eb', border: '1px solid #bfdbfe', borderRadius: 8, padding: '6px 14px', fontWeight: 600, fontSize: '0.78rem', cursor: 'pointer' }}>

                                    <Eye size={14} /> View Full Photo

                                </button>

                            )}

                        </div>

                    </div>



                    <div className="card" style={{ padding: 28 }}>

                        <div style={{ borderBottom: '1.5px solid #f1f5f9', paddingBottom: 16, marginBottom: 24 }}>

                            <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#1e293b' }}>Personal Information</h2>

                            <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: '#94a3b8' }}>To edit details, go to Account Settings</p>

                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>

                            {[

                                { label: 'Full Name', value: profileForm.fullName || user?.full_name || '-', icon: User, color: '#2563eb' },

                                { label: 'Phone Number', value: profileForm.phone || user?.phone || '-', icon: Phone, color: '#16a34a' },

                                { label: 'District', value: profileForm.district || user?.district || '-', icon: MapPin, color: '#dc2626' },

                                { label: 'Place / City', value: profileForm.place || user?.place || '-', icon: MapPin, color: '#7c3aed' },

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

                            <div style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em', color: '#94a3b8', marginBottom: 6 }}>Address</div>

                            <div style={{ fontWeight: 600, color: '#475569', fontSize: '0.875rem', lineHeight: 1.6 }}>{profileForm.address || user?.address || '-'}</div>

                        </div>

                        <div style={{ marginTop: 20, padding: '14px 16px', background: '#fff7ed', borderRadius: 10, border: '1.5px solid #fed7aa', display: 'flex', alignItems: 'center', gap: 10 }}>

                            <Info size={16} color="#ea580c" />

                            <p style={{ margin: 0, fontSize: '0.8rem', color: '#9a3412' }}>

                                This section is <strong>view-only</strong>. To update your details, visit <button onClick={() => setActiveSection('Settings')} style={{ background: 'none', border: 'none', color: '#dc2626', fontWeight: 700, cursor: 'pointer', padding: 0, fontSize: '0.8rem', textDecoration: 'underline' }}>Account Settings</button>.

                            </p>

                        </div>

                    </div>

                </div>

            </div>

        </div>

    );



    const renderSettings = () => (

        <div className="section-content animate-fade-in py-6">

            <div style={{ maxWidth: 900, margin: '0 auto' }}>

                <h1 style={{ marginBottom: 6, fontSize: '1.6rem', fontWeight: 900, color: '#1e293b' }}>Account Settings</h1>

                <p style={{ color: '#64748b', marginBottom: 28, fontSize: '0.875rem' }}>Manage your profile, documents, and account security.</p>



                <div className="card" style={{ padding: 24, marginBottom: 24 }}>

                    <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: 4, color: '#1e293b', display: 'flex', alignItems: 'center', gap: 8 }}>

                        <Camera size={18} color="#2563eb" /> Profile Picture

                    </h3>

                    <p style={{ color: '#64748b', fontSize: '0.8rem', marginBottom: 20 }}>View your current profile picture or upload a new one.</p>



                    <div style={{ display: 'flex', alignItems: 'center', gap: 20, background: '#f8fafc', borderRadius: 12, padding: '16px 20px', marginBottom: 16, border: '1px solid #e2e8f0' }}>

                        <div style={{ width: 64, height: 64, borderRadius: '50%', overflow: 'hidden', background: 'linear-gradient(135deg, #dc2626, #b91c1c)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>

                            {(profilePicPreview || profilePhotoPath) ? (

                                <img

                                    src={profilePicPreview || buildUrl(profilePhotoPath)}

                                    alt="Profile"

                                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}

                                />

                            ) : (

                                <span style={{ color: '#fff', fontWeight: 900, fontSize: '1.4rem' }}>

                                    {user?.full_name ? user.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() : 'E'}

                                </span>

                            )}

                        </div>

                        <div style={{ flex: 1 }}>

                            <div style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.9rem' }}>{user?.full_name || 'Elderly'}</div>

                            <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 2 }}>{profilePhotoPath ? 'Profile photo uploaded' : 'No profile photo yet'}</div>

                        </div>

                        {profilePhotoPath && (

                            <button onClick={() => setShowProfilePicModal(true)}

                                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#eff6ff', color: '#2563eb', border: '1px solid #bfdbfe', borderRadius: 8, padding: '7px 14px', fontWeight: 600, fontSize: '0.8rem', cursor: 'pointer', whiteSpace: 'nowrap' }}>

                                <Eye size={14} /> View

                            </button>

                        )}

                    </div>



                    <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>

                        <input type="file" id="settings-profile-pic" accept="image/*" onChange={handleProfilePicChange} style={{ display: 'none' }} />

                        <button

                            onClick={() => document.getElementById('settings-profile-pic').click()}

                            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#eff6ff', color: '#2563eb', border: '1.5px solid #bfdbfe', borderRadius: 9, padding: '9px 18px', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer' }}

                        >

                            <Camera size={15} /> Change Photo

                        </button>

                        {profilePicPreview && (

                            <span style={{ fontSize: '0.78rem', color: '#16a34a', fontWeight: 600 }}>✓ New photo selected</span>

                        )}

                        <button

                            onClick={handleSaveProfilePic}

                            disabled={!selectedProfilePic}

                            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: selectedProfilePic ? '#16a34a' : '#e2e8f0', color: selectedProfilePic ? '#fff' : '#9ca3af', border: 'none', borderRadius: 9, padding: '9px 18px', fontWeight: 700, fontSize: '0.85rem', cursor: selectedProfilePic ? 'pointer' : 'not-allowed', marginLeft: 'auto' }}

                        >

                            <CheckCircle2 size={15} /> Save Photo

                        </button>

                    </div>

                </div>



                <div className="card" style={{ padding: 24, marginBottom: 24 }}>

                    <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: 4, color: '#1e293b', display: 'flex', alignItems: 'center', gap: 8 }}>

                        <ShieldCheck size={18} color="#7c3aed" /> Verification ID

                    </h3>

                    <p style={{ color: '#64748b', fontSize: '0.8rem', marginBottom: 20 }}>View your current verification document or upload a new one.</p>



                    <div style={{ display: 'flex', alignItems: 'center', gap: 20, background: '#f8fafc', borderRadius: 12, padding: '16px 20px', marginBottom: 16, border: '1px solid #e2e8f0' }}>

                        <div style={{ width: 64, height: 64, borderRadius: 10, overflow: 'hidden', background: '#ede9fe', border: '1.5px dashed #c4b5fd', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>

                            {(idProofPreview || idProofPath) ? (

                                <img

                                    src={idProofPreview || buildUrl(idProofPath)}

                                    alt="ID"

                                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}

                                />

                            ) : (

                                <ShieldCheck size={28} color="#c4b5fd" />

                            )}

                        </div>

                        <div style={{ flex: 1 }}>

                            <div style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.9rem' }}>ID Document</div>

                            <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 2 }}>{idProofPath ? 'Document uploaded' : 'No document uploaded yet'}</div>

                        </div>

                        {idProofPath && (

                            <button onClick={() => setShowIdProofModal(true)}

                                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#faf5ff', color: '#7c3aed', border: '1px solid #e9d5ff', borderRadius: 8, padding: '7px 14px', fontWeight: 600, fontSize: '0.8rem', cursor: 'pointer', whiteSpace: 'nowrap' }}>

                                <Eye size={14} /> View

                            </button>

                        )}

                    </div>



                    <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>

                        <input type="file" id="settings-id-proof" accept="image/*" onChange={handleIdProofChange} style={{ display: 'none' }} />

                        <button

                            onClick={() => document.getElementById('settings-id-proof').click()}

                            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#faf5ff', color: '#7c3aed', border: '1.5px solid #e9d5ff', borderRadius: 9, padding: '9px 18px', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer' }}

                        >

                            <FileText size={15} /> Change ID

                        </button>

                        {idProofPreview && (

                            <span style={{ fontSize: '0.78rem', color: '#16a34a', fontWeight: 600 }}>✓ New document selected</span>

                        )}

                        <button

                            onClick={handleSaveIdProof}

                            disabled={!selectedIdProof}

                            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: selectedIdProof ? '#7c3aed' : '#e2e8f0', color: selectedIdProof ? '#fff' : '#9ca3af', border: 'none', borderRadius: 9, padding: '9px 18px', fontWeight: 700, fontSize: '0.85rem', cursor: selectedIdProof ? 'pointer' : 'not-allowed', marginLeft: 'auto' }}

                        >

                            <CheckCircle2 size={15} /> Save ID

                        </button>

                    </div>

                </div>



                <div className="card" style={{ padding: 24, marginBottom: 24 }}>

                    <div style={{ borderBottom: '1.5px solid #f1f5f9', paddingBottom: 16, marginBottom: 24 }}>

                        <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#1e293b' }}>Personal Information</h2>

                        <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: '#64748b' }}>Update your details and public profile presence.</p>

                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>

                        <div className="form-group">

                            <label className="eld-form-label">Full Name</label>

                            <input type="text" name="fullName" className={`eld-form-input ${realTimeErrors.fullName ? 'error' : ''}`} style={{ background: '#f8fafc' }} value={profileForm.fullName} onChange={handleProfileInputChange} placeholder="Your full name" />

                            {realTimeErrors.fullName && <p style={{ color: 'red', fontSize: '0.7rem', marginTop: 4 }}>{realTimeErrors.fullName}</p>}

                        </div>

                        <div className="form-group">

                            <label className="eld-form-label">Phone Number</label>

                            <input type="tel" name="phone" className={`eld-form-input ${realTimeErrors.phone ? 'error' : ''}`} style={{ background: '#f8fafc' }} value={profileForm.phone} onChange={handleProfileInputChange} placeholder="Your contact number" />

                            {realTimeErrors.phone && <p style={{ color: 'red', fontSize: '0.7rem', marginTop: 4 }}>{realTimeErrors.phone}</p>}

                        </div>

                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>

                        <div className="form-group">

                            <label className="eld-form-label">District</label>

                            <select className="eld-form-input" style={{ background: '#f8fafc' }} value={profileForm.district} onChange={e => setProfileForm({ ...profileForm, district: e.target.value })}>

                                <option value="">Select District</option>

                                {KERALA_DISTRICTS_LIST.map(d => <option key={d} value={d}>{d}</option>)}

                            </select>

                        </div>

                        <div className="form-group">

                            <label className="eld-form-label">Place / City</label>

                            <input type="text" className="eld-form-input" style={{ background: '#f8fafc' }} value={profileForm.place} onChange={e => setProfileForm({ ...profileForm, place: e.target.value })} placeholder="City/Town" />

                        </div>

                    </div>

                    <div className="form-group" style={{ marginBottom: 24 }}>

                        <label className="eld-form-label">Permanent Address</label>

                        <textarea className="eld-form-textarea" rows="3" style={{ background: '#f8fafc' }} value={profileForm.address} onChange={e => setProfileForm({ ...profileForm, address: e.target.value })} placeholder="Your detailed address"></textarea>

                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 20, borderTop: '1px solid #f1f5f9' }}>

                        <button

                            className="eld-save-btn"

                            style={{ padding: '12px 30px', background: 'linear-gradient(135deg, #1d4ed8, #1e40af)', display: 'inline-flex', alignItems: 'center', gap: 8, width: 'auto' }}

                            onClick={handleMainProfileUpdate}

                        >

                            <CheckCircle2 size={16} /> Save Details

                        </button>

                    </div>

                </div>



                <div className="card" style={{ padding: 24 }}>

                    <h3 style={{ margin: '0 0 4px', fontSize: '1.1rem', fontWeight: 800, color: '#1e293b' }}>Security / Change Password</h3>

                    <p style={{ margin: '0 0 24px', fontSize: '0.8rem', color: '#64748b' }}>Update your account security by choosing a strong password.</p>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>

                        <div className="form-group" style={{ position: 'relative' }}>

                            <label className="eld-form-label">New Password</label>

                            <input

                                type={showNewPassword ? "text" : "password"}

                                className="eld-form-input"

                                placeholder="Enter new password"

                                value={passwordForm.newPassword}

                                onChange={e => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}

                                style={{ paddingRight: 40 }}

                            />

                            <button

                                style={{ position: 'absolute', right: 10, top: 35, background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}

                                onClick={() => setShowNewPassword(!showNewPassword)}

                            >

                                {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}

                            </button>

                        </div>

                        <div className="form-group" style={{ position: 'relative' }}>

                            <label className="eld-form-label">Confirm New Password</label>

                            <input

                                type={showConfirmPassword ? "text" : "password"}

                                className="eld-form-input"

                                placeholder="Confirm new password"

                                value={passwordForm.confirmPassword}

                                onChange={e => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}

                                style={{ paddingRight: 40 }}

                            />

                            <button

                                style={{ position: 'absolute', right: 10, top: 35, background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}

                                onClick={() => setShowConfirmPassword(!showConfirmPassword)}

                            >

                                {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}

                            </button>

                        </div>

                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>

                        <button className="eld-save-btn" style={{ background: '#334155', width: 'auto', padding: '11px 28px' }} onClick={handlePasswordUpdate}>Update Password</button>

                    </div>

                </div>

            </div>

        </div>

    );



    const renderActionSection = () => {

        switch (activeSection) {

            case 'Dashboard': return renderDashboardOverview();

            case 'Profile': return renderProfile();

            case 'Settings': return renderSettings();

            case 'My Volunteer': return renderMyVolunteers();

            case 'Ambulance': return renderAmbulanceSection();

            case 'Pre-book Ambulance': return renderPreBookAmbulance();

            case 'Medical': return renderMedical();

            case 'Request Blood': return renderRequestBlood();

            case 'My Blood Requests': return renderMyBloodRequests();

            case 'Organ Search': return renderOrganSearch();

            case 'Accepted Organ Donation': return renderAcceptedOrganDonation();

            case 'History': return renderHistory();

            default: return renderDashboardOverview();

        }

    };



    const renderDashboard = () => {

        if (loading) return (

            <div className="flex-center" style={{ minHeight: '60vh' }}>

                <div style={{ textAlign: 'center' }}>

                    <div className="loading-spinner" style={{ margin: '0 auto 16px' }}></div>

                    <p style={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.1em', fontSize: '0.78rem' }}>

                        Initializing Secure Link...

                    </p>

                </div>

            </div>

        );



        return (

            <div className="volunteer-layout" id="dashboard">

                {/* ── Sidebar ── */}

                <div className="volunteer-sidebar">

                    {/* User block */}

                    <div className="vol-sidebar-user">

                        <div className="vol-sidebar-avatar" style={{ background: '#fee2e2', color: '#dc2626', fontSize: '1.2rem', fontWeight: 800 }}>

                            {user?.full_name?.charAt(0)?.toUpperCase() || 'E'}

                        </div>

                        <div>

                            <div className="vol-sidebar-name">{user?.full_name}</div>

                            <div className="vol-sidebar-district" style={{ color: '#dc2626', fontWeight: 600, fontSize: '0.7rem' }}>

                                🛡 Elderly Member

                            </div>

                        </div>

                    </div>



                    <h3 className="sidebar-title">Safety Menu</h3>

                    <nav className="sidebar-nav">

                        {[

                            { id: 'Dashboard', icon: Navigation, label: 'SOS Dashboard' },

                            { id: 'Profile', icon: User, label: 'My Profile' },

                            { id: 'Settings', icon: Settings, label: 'Account Settings' },

                            { id: 'My Volunteer', icon: UserCheck, label: 'My Volunteer', badge: totalUnread },

                            { id: 'Ambulance', icon: Siren, label: 'Ambulance', badge: myAmbulance?.status === 'pending' ? 1 : 0 },

                            { id: 'Pre-book Ambulance', icon: CalendarClock, label: 'Pre-book Ambulance', badge: myPrebookings.filter(p => p.status === 'Confirmed').length },

                            { id: 'Medical', icon: Activity, label: 'Medical Info' },

                            { id: 'Request Blood', icon: Activity, label: 'Request Blood' },

                            { id: 'My Blood Requests', icon: Heart, label: 'My Blood Requests', badge: myBloodRequests.filter(r => r.status === 'Accepted').length },

                            { id: 'Organ Search', icon: Search, label: 'Organ Search' },

                            { id: 'Accepted Organ Donation', icon: Heart, label: 'Accepted Organ Donation', badge: myOrganRequests.filter(r => r.status === 'Accepted').length },

                            { id: 'History', icon: History, label: 'SOS History' },

                        ].map(item => (

                            <button

                                key={item.id}

                                className={`sidebar-item ${activeSection === item.id ? 'active' : ''}`}

                                onClick={() => setActiveSection(item.id)}

                            >

                                <item.icon size={18} />

                                <span>{item.label}</span>

                                {item.badge > 0 && (

                                    <span className="eld-sidebar-badge blink">{item.badge}</span>

                                )}

                            </button>

                        ))}



                        <button className="sidebar-item logout-item" onClick={logout}>

                            <LogOut size={18} />

                            <span>Sign Out</span>

                        </button>

                    </nav>



                    {/* SOS tip */}

                    <div style={{

                        marginTop: 'auto',

                        padding: '12px',

                        background: '#fff5f5',

                        border: '1px solid #fecaca',

                        borderRadius: '10px',

                        fontSize: '0.72rem',

                        color: '#dc2626',

                        fontWeight: 600,

                        lineHeight: 1.5,

                        display: 'flex',

                        gap: '8px',

                        alignItems: 'flex-start'

                    }}>

                        <ShieldAlert size={14} style={{ flexShrink: 0, marginTop: 1 }} />

                        <span>Use SOS only in real medical emergencies. Every alert triggers local responders.</span>

                    </div>

                </div>



                {/* ── Main Content ── */}

                <div className="volunteer-main-content">

                    {renderActionSection()}

                </div>

            </div>

        );

    };



    const showDashboard = location.hash === '#dashboard';



    return (

        <div className={`volunteer-dashboard-container ${showDashboard ? 'dashboard-mode' : 'landing-mode'}`}>

            <Header />

            {showDashboard ? renderDashboard() : (

                <>

                    <HeroSlider />

                    <AboutSection />

                    <ElderlyServicesSection />

                    <ContentSection />

                    <ContactSection />

                </>

            )}

            {!showDashboard && <Footer />}



            {/* Modal for full size Profile Pic preview */}

            {showProfilePicModal && profilePhotoPath && (

                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }} onClick={() => setShowProfilePicModal(false)}>

                    <div style={{ position: 'relative', maxWidth: '90vw', maxHeight: '90vh' }} onClick={e => e.stopPropagation()}>

                        <button onClick={() => setShowProfilePicModal(false)} style={{ position: 'absolute', top: -45, right: 0, background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}>

                            <X size={32} />

                        </button>

                        <img

                            src={buildUrl(profilePhotoPath)}

                            alt="Profile Full"

                            style={{ maxWidth: '100%', maxHeight: '90vh', borderRadius: 12, boxShadow: '0 0 50px rgba(0,0,0,0.6)' }}

                        />

                    </div>

                </div>

            )}



            {/* Modal for full size ID Proof preview */}

            {showIdProofModal && idProofPath && (

                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }} onClick={() => setShowIdProofModal(false)}>

                    <div style={{ position: 'relative', maxWidth: '90vw', maxHeight: '90vh' }} onClick={e => e.stopPropagation()}>

                        <button onClick={() => setShowIdProofModal(false)} style={{ position: 'absolute', top: -45, right: 0, background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}>

                            <X size={32} />

                        </button>

                        <img

                            src={buildUrl(idProofPath)}

                            alt="ID Proof Full"

                            style={{ maxWidth: '100%', maxHeight: '90vh', borderRadius: 12, boxShadow: '0 0 50px rgba(0,0,0,0.6)' }}

                        />

                    </div>

                </div>

            )}



            {/* Chat Panel */}

            {chatVolunteer && (

                <ChatPanel

                    volunteer={chatVolunteer}

                    onClose={() => { setChatVolunteer(null); fetchVolunteers(); }}

                />

            )}



            {/* AI Companion */}

            <AICompanion />

        </div>

    );

};



export default ElderlyDashboard;

