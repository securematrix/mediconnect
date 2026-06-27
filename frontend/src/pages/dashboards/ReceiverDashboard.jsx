import React, { useState, useEffect, useRef } from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
    LayoutDashboard,
    AlertCircle,
    MapPin,
    Users,
    PlusCircle,
    History,
    Settings,
    LogOut,
    User,
    Heart,
    Hospital,
    Eye,
    EyeOff,
    Search,
    Camera,
    ShieldCheck,
    Maximize2,
    Download,
    X,
    Building2,
    Calendar,
    CheckCircle2,
    Info,
    Clock,
    FileText,
    Phone,
    ChevronRight,
    Weight,
    Activity,
    Bookmark,
    Filter,
    Trash2,
    Ambulance,
    Siren,
    CalendarClock,
    Plus,
    BookMarked,
    Droplet
} from 'lucide-react';
import { validatePhone, validateName, sanitizePhone, sanitizeName, PHONE_ERROR_MESSAGE, NAME_ERROR_MESSAGE } from '../../utils/validation';
import { useLocation, useNavigate } from 'react-router-dom';
import Header from '../../components/landing/Header';
import HeroSlider from '../../components/landing/HeroSlider';
import AboutSection from '../../components/landing/AboutSection';
import ReceiverServicesSection from '../../components/landing/ReceiverServicesSection';
import ContentSection from '../../components/landing/ContentSection';
import ContactSection from '../../components/landing/ContactSection';
import Footer from '../../components/landing/Footer';
import '../../styles/DonorDashboard.css';
import '../../styles/VolunteerDashboard.css';
import BloodRequestChatPanel from '../../components/BloodRequestChatPanel';

// Internal constants to prevent import errors
const KERALA_DISTRICTS_LIST = [
    "Alappuzha", "Ernakulam", "Idukki", "Kannur", "Kasaragod", "Kollam",
    "Kottayam", "Kozhikode", "Malappuram", "Palakkad", "Pathanamthitta",
    "Thiruvananthapuram", "Thrissur", "Wayanad"
];

const DISTRICT_COORDS = {
    "Alappuzha": [9.4981, 76.3388],
    "Ernakulam": [9.9816, 76.2999],
    "Idukki": [9.8500, 76.9700],
    "Kannur": [11.8745, 75.3704],
    "Kasaragod": [12.5102, 74.9852],
    "Kollam": [8.8932, 76.6141],
    "Kottayam": [9.5916, 76.5222],
    "Kozhikode": [11.2588, 75.7804],
    "Malappuram": [11.0510, 76.0711],
    "Palakkad": [10.7867, 76.6548],
    "Pathanamthitta": [9.2648, 76.7870],
    "Thiruvananthapuram": [8.5241, 76.9366],
    "Thrissur": [10.5276, 76.2144],
    "Wayanad": [11.6854, 76.1320]
};

class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }
    static getDerivedStateFromError(error) { return { hasError: true }; }
    componentDidCatch(error, errorInfo) { console.error("Dashboard Section Error:", error, errorInfo); }
    render() {
        if (this.state.hasError) {
            return (
                <div className="card text-center p-8 bg-red-50 text-red-600 border border-red-200 m-4">
                    <AlertCircle size={48} className="mx-auto mb-4" />
                    <h3 className="text-lg font-bold">Something went wrong.</h3>
                    <p className="mb-4">We couldn't load this section. Please refresh properly.</p>
                    <button className="secondary-btn mx-auto" onClick={() => this.setState({ hasError: false })}>Try Again</button>
                </div>
            );
        }
        return this.props.children;
    }
}

const ReceiverDashboard = () => {
    const { user, logout, updateUser } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();

    const [activeTab, setActiveTab] = useState('Overview');
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState({ total: 0, active: 0, fulfilled: 0, emergency: 0 });
    const [recentActivity, setRecentActivity] = useState([]);

    // Data States
    const [emergencyReqs, setEmergencyReqs] = useState([]);
    const [acceptedRequests, setAcceptedRequests] = useState([]);

    // ===== NEW: Blood Search State =====
    const [bloodSearchForm, setBloodSearchForm] = useState({ blood_group: '', district: '', include_compatible: false });
    const [bloodSearchResults, setBloodSearchResults] = useState([]);
    const [bloodSearchLoading, setBloodSearchLoading] = useState(false);
    const [bloodSearchDone, setBloodSearchDone] = useState(false);
    const [selectingDonorId, setSelectingDonorId] = useState(null);
    const [bloodHistory, setBloodHistory] = useState([]);
    const [activeSearchLogs, setActiveSearchLogs] = useState([]);
    const [myBloodRequests, setMyBloodRequests] = useState([]);
    const [chatRequestId, setChatRequestId] = useState(null); // blood request _id whose chat is open

    // ===== Organ Bank Search State (Hospital organs) =====
    const [organSearchBloodGroup, setOrganSearchBloodGroup] = useState('');
    const [organSearchOrganType, setOrganSearchOrganType] = useState('');
    const [organSearchDistrict, setOrganSearchDistrict] = useState('');
    const [organSearchResults, setOrganSearchResults] = useState([]);
    const [organSearchLoading, setOrganSearchLoading] = useState(false);
    const [organSearchDone, setOrganSearchDone] = useState(false);
    const [organRequestingId, setOrganRequestingId] = useState(null);
    const [myOrganRequests, setMyOrganRequests] = useState([]);

    // ===== Selected Donors State =====
    const [selectedDonors, setSelectedDonors] = useState([]); // blood + organ selections
    const [selectedDonorsLoading, setSelectedDonorsLoading] = useState(false);

    // Donation Wizard States
    const [wizardStep, setWizardStep] = useState(1);
    const [isAddingSubProfile, setIsAddingSubProfile] = useState(false);
    const [showEligibilityInfo, setShowEligibilityInfo] = useState(false);
    const [bgSaving, setBgSaving] = useState(false);
    const [formData, setFormData] = useState({
        donationType: 'Blood',
        fullName: '',
        phone: '',
        address: '',
        district: '',
        place: '',
        bloodGroup: '',
        lastDonationDate: '',
        age: '',
        weight: '',
        idProof: null,
        hasHealthIssues: false,
        healthIssueDetails: '',
        vitalsConfirmed: false,
        consent: false,
        lat: '',
        lng: '',
        donor_type: 'self'
    });

    const ALL_BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

    const [realTimeErrors, setRealTimeErrors] = useState({});
    
    // Forms
    const [profileForm, setProfileForm] = useState({
        fullName: user?.full_name || '',
        phone: user?.phone || '',
        district: user?.district || '',
        place: user?.place || '',
        address: user?.address || '',
        lat: '',
        lng: ''
    });

    // Ensure profile form is populated even if `user` object updates late
    useEffect(() => {
        if (user) {
            setProfileForm(prev => ({
                ...prev,
                fullName: user.full_name || '',
                phone: user.phone || '',
                district: user.district || '',
                place: user.place || '',
                address: user.address || ''
            }));
        }
    }, [user]);

    const [passwordForm, setPasswordForm] = useState({ newPassword: '', confirmPassword: '' });
    const [requestForm, setRequestForm] = useState({
        name: '', phone: '', address: '', place: '', district: '', bloodGroup: '', units: '', urgency: 'Normal'
    });


    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [isDashboardVisible, setIsDashboardVisible] = useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);

    // ===== CAMPS STATE =====
    const [camps, setCamps] = useState([]);
    const [savedCamps, setSavedCamps] = useState([]);
    const [campDistrictFilter, setCampDistrictFilter] = useState('');
    const [campsLoading, setCampsLoading] = useState(false);
    const [savedCampsLoading, setSavedCampsLoading] = useState(false);

    // ===== AMBULANCE PRE-BOOKING STATE =====
    const [myPrebookings, setMyPrebookings] = useState([]);
    const [prebookForm, setPrebookForm] = useState({ name: '', contact_number: '', pickup_date: '', pickup_time: '', pickup_place: '', pickup_lat: null, pickup_lng: null, drop_place: '', drop_address: '', drop_lat: null, drop_lng: null, need: '' });
    const [showPrebookForm, setShowPrebookForm] = useState(false);
    const [prebookSubmitting, setPrebookSubmitting] = useState(false);
    const [pickingMap, setPickingMap] = useState(null);
    const mapRef = useRef(null);
    const leafletMap = useRef(null);
    const leafletMarker = useRef(null);

    // Image Management State
    const [selectedProfilePic, setSelectedProfilePic] = useState(null);
    const [selectedIdProof, setSelectedIdProof] = useState(null);
    const [profilePicPreview, setProfilePicPreview] = useState(null);
    const [idProofPreview, setIdProofPreview] = useState(null);
    const [showProfilePicModal, setShowProfilePicModal] = useState(false);
    const [showIdProofModal, setShowIdProofModal] = useState(false);
    // DB-stored paths (from receiver profile API)
    const [profilePhotoPath, setProfilePhotoPath] = useState(user?.profile_photo || null);
    const [idProofPath, setIdProofPath] = useState(null);

    // Helper: build full URL from a relative path
    const buildUrl = (path) => {
        if (!path) return null;
        if (path.startsWith('http')) return path;
        const baseUrl = api.defaults.baseURL ? api.defaults.baseURL.replace('/api', '') : 'http://localhost:5000';
        return `${baseUrl}/${path}`;
    };

    const backendUrl = api.defaults.baseURL ? api.defaults.baseURL.replace('/api', '') : '';

    // Initial Data Fetch
    useEffect(() => {
        setIsDashboardVisible(location.hash === '#dashboard');
        if (location.hash === '#dashboard') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
            if (location.state?.activeTab) {
                setActiveTab(location.state.activeTab);
            }
        }
    }, [location.hash, location.state]);

    useEffect(() => {
        fetchDashboardData();
    }, []);

    const fetchDashboardData = async () => {
        setLoading(true);
        try {
            // Fetch safely
            const profileRes = await api.get('/receiver/profile').catch(() => ({ success: false }));
            const overviewRes = await api.get('/receiver/overview').catch(() => ({ success: false }));
            const myOrganReqRes = await api.get('/hospital/my-organ-requests').catch(() => ({ success: false }));
            const myBloodReqRes = await api.get('/auth/my-blood-requests').catch(() => ({ success: false }));

            if (profileRes?.success && profileRes?.data) {
                const p = profileRes.data;
                setProfileForm(prev => ({
                    ...prev,
                    fullName: p.name || user?.full_name || '',
                    phone: p.phone || '',
                    district: p.district || '',
                    place: p.place || '',
                    address: p.address || '',
                    lat: p.lat || '',
                    lng: p.lng || ''
                }));
                // Store media paths
                if (p.profile_photo) setProfilePhotoPath(p.profile_photo);
                if (p.id_proof_path) setIdProofPath(p.id_proof_path);
            }

            if (overviewRes?.success && overviewRes?.data) {
                setStats(overviewRes.data.stats || { total: 0, active: 0, fulfilled: 0, emergency: 0 });
                setRecentActivity(overviewRes.data.recent_activity || []);
            }

            if (myOrganReqRes?.success) setMyOrganRequests(myOrganReqRes.data || []);
            if (myBloodReqRes?.success) setMyBloodRequests(myBloodReqRes.data || []);
            
            // Initial prebookings fetch
            const prebookRes = await api.get('/ambulance/my-prebookings').catch(() => ({ success: false }));
            if (prebookRes?.success) setMyPrebookings(prebookRes.data || []);
        } catch (err) {
            console.error("Dashboard fetch error:", err);
        } finally {
            setLoading(false);
        }
    };

    // Tab Specific Fetches
    useEffect(() => {
        if (!isDashboardVisible) return;
        const loadTabData = async () => {
            try {
                if (activeTab === 'Overview') {
                    fetchMyPrebookingsR();
                } else if (activeTab === 'Emergency Requests') {
                    const res = await api.get('/receiver/emergency-requests');
                    if (res?.success) setEmergencyReqs(res.data || []);
                } else if (activeTab === 'Nearby Camps') {
                    fetchNearbyCamps(campDistrictFilter);
                } else if (activeTab === 'Saved Camps') {
                    fetchSavedCamps();
                } else if (activeTab === 'Selected Donors') {
                    fetchSelectedDonors();
                } else if (activeTab === 'Blood Search') {
                    // Reset search when switching to tab
                    setBloodSearchResults([]);
                    setBloodSearchDone(false);
                    fetchActiveSearchLogs();
                } else if (activeTab === 'Blood History') {
                    fetchBloodHistory();
                } else if (activeTab === 'Pre-book Ambulance') {
                    fetchMyPrebookingsR();
                }
            } catch (e) {
                console.error("Tab load error", e);
            }
        };
        loadTabData();
    }, [activeTab, isDashboardVisible]);

    // Auto-fill donation form when user opens wizard
    useEffect(() => {
        if (activeTab === 'Donate Blood / Organ' && !isAddingSubProfile && user) {
            setFormData(prev => ({
                ...prev,
                fullName: user.full_name || '',
                phone: user.phone || '',
                address: user.address || '',
                district: user.district || '',
                place: user.place || ''
            }));
        }
    }, [activeTab, user, isAddingSubProfile]);

    // Robust Map Effect with Cleanup
    useEffect(() => {
        if (!isDashboardVisible) return;

        const mapIds = {
            'Profile': 'profile-map',

            'Donate Blood / Organ': 'donate-map'
        };

        const targetId = mapIds[activeTab];
        if (!targetId || (activeTab === 'Donate Blood / Organ' && wizardStep !== 1)) return;

        let mapInstance = null;
        let timer = setTimeout(() => {
            if (!window.L || !document.getElementById(targetId)) return;
            if (document.getElementById(targetId)._leaflet_id) return;

            // Determine Center
            let lat, lng;
            if (activeTab === 'Profile') { lat = profileForm.lat; lng = profileForm.lng; }

            if (activeTab === 'Donate Blood / Organ') { lat = formData.lat; lng = formData.lng; }

            // Check district for fallback
            let district = profileForm.district;
            if (activeTab === 'Donate Blood / Organ') district = formData.district || profileForm.district;

            const center = (lat && lng) ? [lat, lng] : (DISTRICT_COORDS[district] || [10.8505, 76.2711]);
            const zoom = (lat && lng) ? 13 : (district ? 11 : 7);

            mapInstance = window.L.map(targetId).setView(center, zoom);
            window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(mapInstance);

            let marker;
            if (lat && lng) {
                marker = window.L.marker([lat, lng]).addTo(mapInstance);
            }

            mapInstance.on('click', (e) => {
                const { lat, lng } = e.latlng;
                if (marker) mapInstance.removeLayer(marker);
                marker = window.L.marker(e.latlng).addTo(mapInstance);

                // Update State

                if (activeTab === 'Donate Blood / Organ') setFormData(prev => ({ ...prev, lat, lng }));
            });

        }, 300);

        return () => {
            clearTimeout(timer);
            if (mapInstance) {
                mapInstance.off();
                mapInstance.remove();
            }
        };
    }, [activeTab, isDashboardVisible, profileForm.district, wizardStep, formData.district]);

    // ===== CAMPS FETCH FUNCTIONS =====
    const fetchNearbyCamps = async (district = '') => {
        setCampsLoading(true);
        try {
            const res = await api.get(`/hospital/camps/nearby?district=${district}`);
            if (res.success) setCamps(res.data || []);
        } catch (err) { console.error('Error fetching camps:', err); }
        finally { setCampsLoading(false); }
    };

    const fetchSavedCamps = async () => {
        setSavedCampsLoading(true);
        try {
            const res = await api.get('/hospital/camps/saved');
            if (res.success) setSavedCamps(res.data || []);
        } catch (err) { console.error('Error fetching saved camps:', err); }
        finally { setSavedCampsLoading(false); }
    };

    const handleSaveCamp = async (campId) => {
        try {
            const res = await api.post(`/hospital/camps/${campId}/save`);
            if (res.success) {
                fetchNearbyCamps(campDistrictFilter);
            }
        } catch (err) {
            alert(err?.response?.data?.message || 'Failed to save camp.');
        }
    };

    const handleUnsaveCamp = async (campId) => {
        if (!window.confirm('Are you sure you want to unsave this camp?')) return;
        try {
            const res = await api.delete(`/hospital/camps/${campId}/unsave`);
            if (res.success) {
                alert('Camp removed from saved list.');
                fetchSavedCamps();
            }
        } catch (err) {
            console.error('Error unsaving camp:', err);
            alert(err?.response?.data?.message || 'Failed to unsave camp.');
        }
    };

    // Handlers
    const handleLogout = () => { logout(); navigate('/'); };

    const handleProfileUpdate = async () => {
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
                full_name: profileForm.fullName,
                phone: profileForm.phone,
                district: profileForm.district,
                place: profileForm.place,
                address: profileForm.address
            };
            const res = await api.put('/receiver/profile', payload);
            if (res?.success) {
                alert("Profile details saved successfully!");
                updateUser({
                    full_name: profileForm.fullName,
                    district: profileForm.district,
                    place: profileForm.place
                });
                fetchDashboardData();
            }
        } catch (e) { alert("Failed to update profile."); }
    };


    const handlePasswordUpdate = async () => {
        if (passwordForm.newPassword !== passwordForm.confirmPassword) return alert("Passwords do not match");
        try {
            const res = await api.put('/auth/change-password', { password: passwordForm.newPassword });
            if (res?.success) { alert("Password updated successfully!"); setPasswordForm({ newPassword: '', confirmPassword: '' }); }
        } catch (e) { alert("Failed to update password"); }
    };

    // Image Management Functions
    const handleProfilePicChange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const validTypes = ['image/jpeg', 'image/jpg', 'image/png'];
        if (!validTypes.includes(file.type)) return alert('Please select a valid image file (JPG, JPEG, or PNG)');
        if (file.size > 5 * 1024 * 1024) return alert('File size must be less than 5MB');
        setSelectedProfilePic(file);
        setProfilePicPreview(URL.createObjectURL(file));
    };

    const handleIdProofChange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const validTypes = ['image/jpeg', 'image/jpg', 'image/png'];
        if (!validTypes.includes(file.type)) return alert('Please select a valid image file (JPG, JPEG, or PNG)');
        if (file.size > 5 * 1024 * 1024) return alert('File size must be less than 5MB');
        setSelectedIdProof(file);
        setIdProofPreview(URL.createObjectURL(file));
    };

    const handleSaveProfilePic = async () => {
        if (!selectedProfilePic) return alert('Please select a new profile picture first');
        try {
            const fd = new FormData();
            fd.append('profile_picture', selectedProfilePic);
            const res = await api.put('/receiver/update-profile-picture', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
            if (res.success) {
                alert('Profile picture updated successfully!');
                updateUser({ profile_photo: res.data.profile_photo_path });
                setProfilePhotoPath(res.data.profile_photo_path);
                setSelectedProfilePic(null);
                setProfilePicPreview(null);
                fetchDashboardData();
            }
        } catch (e) { alert('Failed to update profile picture'); }
    };

    const handleSaveIdProof = async () => {
        if (!selectedIdProof) return alert('Please select a new ID proof first');
        try {
            const fd = new FormData();
            fd.append('id_proof', selectedIdProof);
            const res = await api.put('/receiver/update-id-proof', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
            if (res.success) {
                alert('ID proof updated successfully!');
                if (res.data?.id_proof_path) setIdProofPath(res.data.id_proof_path);
                setSelectedIdProof(null);
                setIdProofPreview(null);
                fetchDashboardData();
            }
        } catch (e) { alert('Failed to update ID proof'); }
    };

    const handleRequestSubmit = async () => {
        if (!validateName(requestForm.name)) {
            alert(NAME_ERROR_MESSAGE);
            return;
        }
        if (!validatePhone(requestForm.phone)) {
            alert(PHONE_ERROR_MESSAGE);
            return;
        }
        if (!requestForm.name || !requestForm.phone || !requestForm.bloodGroup || !requestForm.units || !requestForm.address || !requestForm.district || !requestForm.place) {
            alert("Please fill all required fields");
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
                setActiveTab('My Blood Requests');
                fetchDashboardData();
            }
        } catch (e) {
            console.error(e);
            alert("Failed to submit blood request.");
        }
    };


// ========== ACCEPTED REQUESTS WORKFLOW FUNCTIONS ==========

const fetchAcceptedRequests = async () => {
    try {
        const res = await api.get('/receiver/accepted-requests');
        if (res?.success) {
            setAcceptedRequests(res.data || []);
        }
    } catch (err) {
        console.error('Failed to fetch accepted requests:', err);
    }
};



// ===== NEW: Blood Search Handlers =====
const handleBloodSearch = async () => {
    if (!bloodSearchForm.blood_group) {
        alert('Please select Blood Group.');
        return;
    }
    setBloodSearchLoading(true);
    setBloodSearchResults([]);
    setBloodSearchDone(false);
    try {
        const res = await api.get('/receiver/search-donors', {
            params: {
                blood_group: bloodSearchForm.blood_group,
                district: bloodSearchForm.district,
                include_compatible: bloodSearchForm.include_compatible
            }
        });
        if (res?.success) {
            setBloodSearchResults(res.data || []);
            setBloodSearchDone(true);
        }
    } catch (err) {
        alert('Search failed: ' + (err?.message || 'Unknown error'));
    } finally {
        setBloodSearchLoading(false);
    }
};

const handleSelectDonor = async (donorId) => {
    setSelectingDonorId(donorId);
    try {
        const res = await api.post('/receiver/select-donor', {
            donor_id: donorId,
            blood_group: bloodSearchForm.blood_group,
            district: bloodSearchForm.district
        });
        if (res?.success) {
            alert('✅ Donor selected! They will be notified and can accept your request. Check Blood History for updates.');
            fetchActiveSearchLogs();
        } else {
            alert(res?.message || 'Failed to select donor.');
        }
    } catch (err) {
        const msg = err?.response?.data?.message || err?.message || 'Failed to select donor.';
        alert(msg);
    } finally {
        setSelectingDonorId(null);
    }
};

const fetchBloodHistory = async () => {
    try {
        const res = await api.get('/receiver/blood-history');
        if (res?.success) setBloodHistory(res.data || []);
    } catch (err) {
        console.error('Failed to fetch blood history:', err);
    }
};

const fetchActiveSearchLogs = async () => {
    try {
        const res = await api.get('/receiver/search-log-status');
        if (res?.success) setActiveSearchLogs(res.data || []);
    } catch (err) {
        console.error('Failed to fetch active search logs:', err);
    }
};

// ===== Organ Search Handlers =====
const handleOrganSearch = async () => {
    if (!organSearchOrganType) { alert('Please select an organ type.'); return; }
    setOrganSearchLoading(true);
    setOrganSearchResults([]);
    setOrganSearchDone(false);
    try {
        const res = await api.get('/receiver/search-organ-donors', {
            params: {
                organ_type: organSearchOrganType,
                blood_group: organSearchBloodGroup,
                district: organSearchDistrict
            }
        });
        if (res?.success) {
            setOrganSearchResults(res.data || []);
            setOrganSearchDone(true);
        }
    } catch (err) {
        alert('Organ search failed: ' + (err?.message || 'Unknown error'));
    } finally {
        setOrganSearchLoading(false);
    }
};

const handleSelectOrganDonor = async (donorId) => {
    setSelectingOrganDonorId(donorId);
    try {
        const res = await api.post('/receiver/select-organ-donor', {
            donor_id: donorId,
            organ_type: organSearchOrganType,
            blood_group: organSearchBloodGroup,
            district: organSearchDistrict
        });
        if (res?.success) {
            alert('✅ Organ donor selected! They will be notified.');
            fetchSelectedDonors();
        } else {
            alert(res?.message || 'Failed to select organ donor.');
        }
    } catch (err) {
        alert(err?.response?.data?.message || 'Failed to select organ donor.');
    } finally {
        setSelectingOrganDonorId(null);
    }
};

// ===== Selected Donors Fetch =====
const fetchSelectedDonors = async () => {
    setSelectedDonorsLoading(true);
    try {
        const res = await api.get('/receiver/selected-donors');
        if (res?.success) setSelectedDonors(res.data || []);
    } catch (err) {
        console.error('Failed to fetch selected donors:', err);
    } finally {
        setSelectedDonorsLoading(false);
    }
};

// ===== NEW: Donation Wizard Handlers =====
const handleDonorTypeToggle = (type) => {
    setIsAddingSubProfile(type === 'sub');
    setFormData(prev => ({
        ...prev,
        donor_type: type,
        fullName: type === 'self' ? (user?.full_name || '') : '',
        phone: type === 'self' ? (user?.phone || '') : '',
        address: type === 'self' ? (user?.address || '') : '',
        district: type === 'self' ? (user?.district || '') : '',
        place: type === 'self' ? (user?.place || '') : ''
    }));
};

const handleInputChange = (e) => {
    const { name, value, type, checked, files } = e.target;
    
    let processedValue = value;
    const newErrors = { ...realTimeErrors };

    if (name === 'fullName' || name === 'patientName') {
        processedValue = sanitizeName(value);
        if (processedValue.length > 0 && !validateName(processedValue)) newErrors[name] = NAME_ERROR_MESSAGE;
        else delete newErrors[name];
    } else if (name === 'phone') {
        processedValue = sanitizePhone(value);
        if (processedValue.length > 0 && processedValue.length !== 10) newErrors[name] = "Phone number must be exactly 10 digits";
        else delete newErrors[name];
    }
    
    setRealTimeErrors(newErrors);

    if (type === 'checkbox') {
        setFormData({ ...formData, [name]: checked });
    } else if (type === 'file') {
        setFormData({ ...formData, [name]: files[0] });
    } else {
        setFormData({ ...formData, [name]: processedValue });
    }
};

const handleWizardNext = () => {
    if (wizardStep === 1) {
        if (!formData.district || !formData.fullName || !formData.phone || !formData.bloodGroup) {
            alert("Please fill all contact and location fields.");
            return;
        }
        if (!validateName(formData.fullName)) {
            alert(NAME_ERROR_MESSAGE);
            return;
        }
        if (!validatePhone(formData.phone)) {
            alert(PHONE_ERROR_MESSAGE);
            return;
        }
    }
    if (wizardStep === 2) {
        if (formData.hasHealthIssues && !formData.healthIssueDetails) {
            alert("Please specify your health issues.");
            return;
        }
    }
    if (wizardStep === 3) {
        if (!formData.idProof) {
            alert("Please upload an Identity Proof document.");
            return;
        }
    }
    setWizardStep(prev => prev + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
};

const handleWizardSubmit = async () => {
    if (!formData.vitalsConfirmed || !formData.consent) {
        alert("You must confirm your vitals and give consent to proceed.");
        return;
    }

    const submitData = new FormData();
    Object.keys(formData).forEach(key => {
        if (key === 'idProof' && formData[key]) {
            submitData.append('idProof', formData[key]);
        } else {
            submitData.append(key, formData[key]);
        }
    });

    // Add sub_profile flag
    submitData.append('is_sub_profile', isAddingSubProfile);

    try {
        setBgSaving(true);
        const res = await api.post('/donor/donate', submitData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        });
        if (res.success) {
            alert("Donation registration successful!");
            setWizardStep(1);
            setActiveTab('Overview');
            fetchDashboardData();
        }
    } catch (err) {
        alert("Failed to submit donation record: " + (err.response?.data?.message || err.message));
    } finally {
        setBgSaving(false);
    }
};

// ===== PRE-BOOKING FUNCTIONS =====
const fetchMyPrebookingsR = async () => {
    try {
        const res = await api.get('/ambulance/my-prebookings');
        if (res.success) setMyPrebookings(res.data);
    } catch (e) { console.error(e); }
};

const submitPrebookFormR = async () => {
    const required = ['name', 'contact_number', 'pickup_date', 'pickup_time', 'pickup_place', 'drop_place', 'drop_address'];
    for (const f of required) {
        if (!prebookForm[f]) { alert('Please fill in: ' + f.replace(/_/g, ' ')); return; }
    }
    setPrebookSubmitting(true);
    try {
        const payload = { ...prebookForm, district: user?.district || '' };
        const res = await api.post('/ambulance/prebook', payload);
        if (res.success) {
            alert(res.message);
            setPrebookForm({ name: '', contact_number: '', pickup_date: '', pickup_time: '', pickup_place: '', pickup_lat: null, pickup_lng: null, drop_place: '', drop_address: '', drop_lat: null, drop_lng: null, need: '' });
            setShowPrebookForm(false);
            fetchMyPrebookingsR();
        }
    } catch (e) { alert(e?.response?.data?.message || 'Pre-booking failed.'); }
    finally { setPrebookSubmitting(false); }
};

const handleCancelPrebookR = async (pbId) => {
    if (!window.confirm('Cancel this pre-booking?')) return;
    try {
        const res = await api.delete('/ambulance/prebook/' + pbId + '/cancel');
        if (res.success) { alert(res.message); fetchMyPrebookingsR(); }
    } catch (e) { alert(e?.response?.data?.message || 'Cancel failed.'); }
};

const openMapPickerR = (type) => {
    setPickingMap(type);
    setTimeout(() => {
        if (!mapRef.current) return;
        if (leafletMap.current) { leafletMap.current.remove(); leafletMap.current = null; }
        const L = window.L;
        if (!L) { alert('Map library not loaded.'); return; }
        const map = L.map(mapRef.current, { center: [10.8505, 76.2711], zoom: 8 });
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
        map.on('click', async (e) => {
            const { lat, lng } = e.latlng;
            if (leafletMarker.current) leafletMarker.current.remove();
            leafletMarker.current = L.marker([lat, lng]).addTo(map);
            let place = lat.toFixed(5) + ', ' + lng.toFixed(5);
            try {
                const r = await fetch('https://nominatim.openstreetmap.org/reverse?format=json&lat=' + lat + '&lon=' + lng);
                const d = await r.json();
                place = d.display_name || place;
            } catch (_) { }
            if (type === 'pickup') setPrebookForm(p => ({ ...p, pickup_lat: lat, pickup_lng: lng, pickup_place: place }));
            else setPrebookForm(p => ({ ...p, drop_lat: lat, drop_lng: lng, drop_address: place }));
        });
        leafletMap.current = map;
    }, 100);
};

const closeMapPickerR = () => {
    if (leafletMap.current) { leafletMap.current.remove(); leafletMap.current = null; }
    setPickingMap(null);
};

const renderSidebar = () => (
    <aside className={`donor-sidebar ${isSidebarOpen ? 'open' : 'closed'}`}>
        <div className="sidebar-header">
            <h2 className="sidebar-title">Receiver Panel</h2>
            <p className="text-xs text-gray-500 mt-1 uppercase font-bold tracking-wider">MediConnect Pro</p>
        </div>
        <nav className="sidebar-nav">
            {[
                { name: 'Overview', icon: LayoutDashboard },
                { name: 'Profile', icon: User },
                { name: 'Blood Search', icon: Search },
                { name: 'Organ Search', icon: Heart },
                { name: 'Accepted Organ Donation', icon: Heart, badge: myOrganRequests.filter(r => r.status === 'Accepted').length },
                { name: 'My Blood Requests', icon: Heart, badge: myBloodRequests.filter(r => r.status === 'Accepted').length },
                { name: 'Blood History', icon: History },
                { name: 'Request Blood', icon: PlusCircle },

                { name: 'Nearby Camps', icon: Building2 },
                { name: 'Saved Camps', icon: Bookmark },
                { name: 'Pre-book Ambulance', icon: Ambulance },
                { name: 'Settings', icon: Settings },
            ].map(item => (
                <button
                    key={item.name}
                    className={`sidebar-nav-item ${activeTab === item.name ? 'active' : ''}`}
                    onClick={() => {
                        setActiveTab(item.name);
                        if (item.name === 'Selected Donors') fetchSelectedDonors();
                    }}
                >
                    <item.icon className="sidebar-icon" size={20} />
                    <span className="sidebar-label">{item.name}</span>
                    {item.badge > 0 && (
                        <span style={{ background: '#dc2626', color: '#fff', borderRadius: '50%', fontSize: '10px', fontWeight: 'bold', width: '18px', height: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{item.badge}</span>
                    )}
                    {activeTab === item.name && !item.badge && <ChevronRight size={14} className="ml-auto" />}
                </button>
            ))}
        </nav>
        <div className="sidebar-footer">
            <button className="sidebar-logout-btn" onClick={handleLogout}>
                <LogOut size={20} />
                <span>Sign Out</span>
            </button>
        </div>
    </aside>
);

const renderSection = () => {
    return (
        <>
            {chatRequestId && (
                <BloodRequestChatPanel
                    requestId={chatRequestId}
                    currentUser={user}
                    onClose={() => setChatRequestId(null)}
                />
            )}
            {(() => {
                switch (activeTab) {
        case 'Overview':
            const nextBooking = myPrebookings.find(b => b.status === 'Confirmed' || b.status === 'Pending');
            return (
                <div className="section-content animate-fade-in" style={{ padding: '20px 0' }}>
                    {/* Professional Header with Glassmorphism Effect */}
                    <div style={{ 
                        background: 'linear-gradient(135deg, #1e293b 0%, #334155 100%)', 
                        borderRadius: '24px', 
                        padding: '40px', 
                        color: 'white', 
                        marginBottom: '32px',
                        position: 'relative',
                        overflow: 'hidden',
                        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)'
                    }}>
                        <div style={{ position: 'absolute', top: '-20px', right: '-20px', width: '200px', height: '200px', background: 'rgba(255,255,255,0.03)', borderRadius: '50%' }}></div>
                        <div style={{ position: 'absolute', bottom: '10px', right: '100px', width: '100px', height: '100px', background: 'rgba(255,255,255,0.05)', borderRadius: '50%' }}></div>
                        
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', position: 'relative', zIndex: 1 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
                                <div style={{ 
                                    width: '80px', height: '80px', borderRadius: '20px', 
                                    background: 'rgba(255,255,255,0.1)', backdropFilter: 'blur(10px)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    border: '1px solid rgba(255,255,255,0.2)'
                                }}>
                                    <User size={40} color="#fff" />
                                </div>
                                <div>
                                    <h1 style={{ margin: 0, fontSize: '2rem', fontWeight: 900, letterSpacing: '-0.025em', color: '#fff' }}>
                                        Welcome back, {profileForm.fullName || user?.full_name?.split(' ')[0]} 
                                    </h1>
                                    <p style={{ margin: '8px 0 0', opacity: 0.9, fontSize: '1.1rem', fontWeight: 500, color: '#fff' }}>
                                        Everything looks good. You have <strong style={{ color: '#fbbf24' }}>{stats.active} active</strong> requests today.
                                    </p>
                                    <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
                                        <span style={{ background: 'rgba(34, 197, 94, 0.2)', color: '#4ade80', padding: '4px 12px', borderRadius: '50px', fontSize: '0.75rem', fontWeight: 800, border: '1px solid rgba(34, 197, 94, 0.3)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                            <ShieldCheck size={14} /> VERIFIED RECEIVER
                                        </span>
                                        <span style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', padding: '4px 12px', borderRadius: '50px', fontSize: '0.75rem', fontWeight: 800, border: '1px solid rgba(255,255,255,0.1)' }}>
                                            ID: MC-{user?._id?.slice(-6).toUpperCase()}
                                        </span>
                                    </div>
                                </div>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                                <div style={{ fontSize: '0.8rem', opacity: 0.6, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Current Location</div>
                                <div style={{ fontSize: '1rem', fontWeight: 700, marginTop: '4px', display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'flex-end' }}>
                                    <MapPin size={16} color="#ef4444" /> {user?.district || 'Kerala, IN'}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Enhanced Stats Cards */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '20px', marginBottom: '32px' }}>
                        {[
                            { label: 'Total Postings', value: stats.total, icon: FileText, color: '#2563eb', bg: '#eff6ff', desc: 'Requests made so far' },
                            { label: 'Pending Help', value: stats.active, icon: Clock, color: '#d97706', bg: '#fff7ed', desc: 'Awaiting completion' },
                            { label: 'Connections', value: stats.fulfilled, icon: CheckCircle2, color: '#059669', bg: '#ecfdf5', desc: 'Successful help found' },
                            { label: 'Alert Status', value: stats.emergency > 0 ? 'Urgent' : 'Normal', icon: AlertCircle, color: stats.emergency > 0 ? '#dc2626' : '#6366f1', bg: stats.emergency > 0 ? '#fef2f2' : '#f5f3ff', desc: 'System monitor alert' },
                        ].map((s, i) => (
                            <div key={i} className="card" style={{ padding: '24px', border: '1px solid #f1f5f9', display: 'flex', flexDirection: 'column', gap: '16px', transition: 'transform 0.2s', cursor: 'default' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: s.bg, color: s.color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <s.icon size={24} />
                                    </div>
                                    <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Insight</span>
                                </div>
                                <div>
                                    <div style={{ fontSize: '1.8rem', fontWeight: 900, color: '#1e293b' }}>{s.value}</div>
                                    <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#475569', marginTop: '2px' }}>{s.label}</div>
                                    <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '4px' }}>{s.desc}</div>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '24px' }}>
                        <div>
                            {/* Quick Actions Hub */}
                            <div className="card shadow-sm mb-6" style={{ padding: '24px' }}>
                                <h3 style={{ margin: '0 0 20px', fontSize: '1.1rem', fontWeight: 800, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    <LayoutDashboard size={20} color="#2563eb" /> Quick Service Hub
                                </h3>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
                                    {[
                                        { tab: 'Blood Search', label: 'Find Blood', icon: Search, color: '#dc2626', bg: '#fef2f2' },
                                        { tab: 'Nearby Camps', label: 'Donation Camps', icon: MapPin, color: '#059669', bg: '#ecfdf5' },
                                        { tab: 'Pre-book Ambulance', label: 'Ambulance', icon: Ambulance, color: '#d97706', bg: '#fff7ed' },
                                        { tab: 'Saved Camps', label: 'Saved Items', icon: Bookmark, color: '#7c3aed', bg: '#f5f3ff' },
                                        { tab: 'Blood History', label: 'History Logs', icon: History, color: '#475569', bg: '#f8fafc' },
                                    ].map(act => (
                                        <button 
                                            key={act.tab}
                                            onClick={() => setActiveTab(act.tab)}
                                            style={{ 
                                                padding: '16px', borderRadius: '16px', border: '1px solid #f1f5f9', background: '#fff',
                                                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px',
                                                cursor: 'pointer', transition: 'all 0.2s'
                                            }}
                                            onMouseOver={e => { e.currentTarget.style.borderColor = act.color; e.currentTarget.style.transform = 'translateY(-2px)'; }}
                                            onMouseOut={e => { e.currentTarget.style.borderColor = '#f1f5f9'; e.currentTarget.style.transform = 'translateY(0)'; }}
                                        >
                                            <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: act.bg, color: act.color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                <act.icon size={20} />
                                            </div>
                                            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569' }}>{act.label}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div>
                            {/* Upcoming Pre-booking Card */}
                            <div className="card shadow-sm mb-6" style={{ background: 'linear-gradient(135deg, #2563eb, #1d4ed8)', color: '#fff', border: 'none', padding: '24px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                                    <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#fff' }}>Scheduled Trips</h3>
                                    <Ambulance size={20} />
                                </div>
                                {nextBooking ? (
                                    <div>
                                        <div style={{ background: 'rgba(255,255,255,0.1)', borderRadius: '12px', padding: '16px', marginBottom: '16px' }}>
                                            <div style={{ fontSize: '0.8rem', opacity: 0.8, fontWeight: 700 }}>NEAREST BOOKING</div>
                                            <div style={{ fontSize: '1.2rem', fontWeight: 900, marginTop: '4px' }}>{new Date(nextBooking.pickup_date).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })} • {nextBooking.pickup_time}</div>
                                        </div>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.85rem' }}>
                                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                                <MapPin size={14} style={{ opacity: 0.7 }} /> <span>{nextBooking.pickup_place}</span>
                                            </div>
                                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                                <Hospital size={14} style={{ opacity: 0.7 }} /> <span>{nextBooking.drop_place}</span>
                                            </div>
                                        </div>
                                        <button onClick={() => setActiveTab('Pre-book Ambulance')} style={{ width: '100%', marginTop: '20px', background: '#fff', color: '#2563eb', border: 'none', padding: '10px', borderRadius: '10px', fontWeight: 800, cursor: 'pointer', fontSize: '0.85rem' }}>Manage Bookings</button>
                                    </div>
                                ) : (
                                    <div style={{ textAlign: 'center', padding: '20px 0' }}>
                                        <p style={{ margin: '0 0 16px', fontSize: '0.9rem', opacity: 0.9 }}>No upcoming ambulance trips scheduled.</p>
                                        <button onClick={() => setActiveTab('Pre-book Ambulance')} style={{ background: '#fff', color: '#2563eb', border: 'none', padding: '10px 20px', borderRadius: '10px', fontWeight: 800, cursor: 'pointer', fontSize: '0.85rem' }}>Schedule Now</button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    <footer style={{ marginTop: '60px', padding: '30px 0', borderTop: '1px solid #f1f5f9', textAlign: 'center' }}>
                        <p style={{ margin: 0, color: '#94a3b8', fontSize: '0.85rem', fontWeight: 500 }}>
                            &copy; 2024 MediConnect Pro Emergency Response Network. All critical data is encrypted.
                        </p>
                    </footer>
                </div>
            );

        // ===== NEW: BLOOD SEARCH SECTION =====
        case 'Blood Search':
            return (
                <div className="section-content animate-fade-in">
                    <h1>Find Blood Donors</h1>
                    <p className="text-gray-500 mb-6">Search available donors by blood group and district. Results show instantly with direct contact options.</p>

                    <div className="card mb-6" style={{ background: 'linear-gradient(135deg, #fff5f5 0%, #fff 100%)', border: '1px solid #fecaca' }}>
                        <h3 className="mb-4" style={{ color: '#dc2626' }}>🔍 Search Donors</h3>
                        <div className="grid-2 gap-4 mb-4">
                            <div className="form-group">
                                <label>Blood Group Required *</label>
                                <select
                                    className="form-control"
                                    value={bloodSearchForm.blood_group}
                                    onChange={e => setBloodSearchForm({ ...bloodSearchForm, blood_group: e.target.value })}
                                >
                                    <option value="">Select Blood Group</option>
                                    {ALL_BLOOD_GROUPS.map(bg => <option key={bg} value={bg}>{bg}</option>)}
                                </select>
                            </div>
                            <div className="form-group">
                                <label>District (Optional)</label>
                                <select
                                    className="form-control"
                                    value={bloodSearchForm.district}
                                    onChange={e => setBloodSearchForm({ ...bloodSearchForm, district: e.target.value })}
                                >
                                    <option value="">All Districts (Kerala)</option>
                                    {KERALA_DISTRICTS_LIST.map(d => <option key={d} value={d}>{d}</option>)}
                                </select>
                            </div>
                        </div>

                        {/* Matching Logic Toggle */}
                        <div className="form-group mb-6 p-3 bg-red-50 rounded-lg flex items-center justify-between border border-red-100">
                            <div className="flex items-center gap-2">
                                <ShieldCheck className="text-red-600" size={20} />
                                <div>
                                    <label className="font-bold m-0 block" style={{ color: '#991b1b' }}>Include Matching Blood Types?</label>
                                    <p className="text-xs text-red-700 m-0">Shows donors who are compatible with {bloodSearchForm.blood_group || 'selected group'}</p>
                                </div>
                            </div>
                            <label className="switch">
                                <input
                                    type="checkbox"
                                    checked={bloodSearchForm.include_compatible}
                                    onChange={e => setBloodSearchForm({ ...bloodSearchForm, include_compatible: e.target.checked })}
                                />
                                <span className="slider"></span>
                            </label>
                        </div>

                        <button
                            className="primary-btn w-full py-3 text-lg font-bold shadow-hover"
                            style={{ background: '#dc2626' }}
                            onClick={handleBloodSearch}
                            disabled={bloodSearchLoading}
                        >
                            {bloodSearchLoading ? '🔍 Searching...' : '🔍 Search Donors'}
                        </button>
                    </div>

                    {/* Active Requests Status */}
                    {activeSearchLogs.length > 0 && (
                        <div className="card mb-6" style={{ borderLeft: '4px solid #3b82f6', background: '#eff6ff' }}>
                            <h4 className="mb-3 text-blue-800">📋 Your Active Requests</h4>
                            {activeSearchLogs.map(log => {
                                const statusColor = log.status === 'pending' ? '#f97316' : '#3b82f6';
                                return (
                                    <div key={log._id} className="flex items-center justify-between py-2 border-b last:border-0">
                                        <div>
                                            <span className="font-semibold">{log.donor_name}</span>
                                            <span className="text-sm text-gray-500 ml-2">({log.blood_group} · {log.district})</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span style={{
                                                padding: '3px 10px',
                                                borderRadius: '50px',
                                                fontWeight: '600',
                                                fontSize: '12px',
                                                background: log.status === 'pending' ? '#fff7ed' : '#eff6ff',
                                                color: statusColor,
                                                textTransform: 'capitalize'
                                            }}>
                                                {log.status}
                                            </span>
                                            {log.status === 'accepted' && (
                                                <button
                                                    onClick={() => setChatRequestId(log._id)}
                                                    className="vol-action-btn vol-btn-msg"
                                                    style={{ 
                                                        padding: '4px 10px', 
                                                        fontSize: '11px', 
                                                        borderRadius: '50px',
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: '4px'
                                                    }}
                                                >
                                                    💬 Chat & View
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {/* Search Results */}
                    {bloodSearchDone && (
                        <div>
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="m-0">
                                    {bloodSearchResults.length > 0
                                        ? `✅ Found ${bloodSearchResults.length} donor${bloodSearchResults.length > 1 ? 's' : ''}`
                                        : '❌ No donors found'}
                                </h3>
                                {bloodSearchResults.length > 0 && (
                                    <span className="text-sm text-gray-500">
                                        Showing available donors for <strong>{bloodSearchForm.blood_group}</strong> in <strong>{bloodSearchForm.district}</strong>
                                    </span>
                                )}
                            </div>

                            {bloodSearchResults.length === 0 ? (
                                <div className="card text-center py-16">
                                    <Users size={48} className="text-gray-300 mx-auto mb-4" />
                                    <h3 className="text-gray-400">No available donors found</h3>
                                    <p className="text-gray-400 text-sm">Try a different blood group or district, or check back later.</p>
                                </div>
                            ) : (
                                <div className="grid-2 gap-6">
                                    {bloodSearchResults.map(donor => (
                                        <div key={donor.donor_id} className="card" style={{ border: '1px solid #e5e7eb', transition: 'box-shadow 0.2s' }}>
                                            {/* Donor Header */}
                                            <div className="flex items-start justify-between mb-4">
                                                <div className="flex items-center gap-3">
                                                    <div style={{
                                                        width: '48px', height: '48px',
                                                        background: '#dc2626', borderRadius: '50%',
                                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                        color: '#fff', fontWeight: 'bold', fontSize: '18px', flexShrink: 0
                                                    }}>
                                                        {donor.name ? donor.name.charAt(0).toUpperCase() : '?'}
                                                    </div>
                                                    <div>
                                                        <h3 className="m-0 text-lg font-bold">{donor.name}</h3>
                                                        <div className="flex gap-2 mt-1 flex-wrap">
                                                            {donor.blood_groups.map(bg => (
                                                                <span key={bg} style={{
                                                                    padding: '2px 8px',
                                                                    borderRadius: '50px',
                                                                    background: bg === donor.matched_blood_group ? '#dc2626' : '#fee2e2',
                                                                    color: bg === donor.matched_blood_group ? '#fff' : '#dc2626',
                                                                    fontWeight: 'bold',
                                                                    fontSize: '12px'
                                                                }}>
                                                                    {bg === donor.matched_blood_group ? '✓ ' : ''}{bg}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>
                                                <span style={{
                                                    padding: '4px 10px',
                                                    borderRadius: '50px',
                                                    background: '#f0fdf4',
                                                    color: '#22c55e',
                                                    fontWeight: '600',
                                                    fontSize: '12px'
                                                }}>
                                                    ● Available
                                                </span>
                                            </div>

                                            {/* Donor Info */}
                                            <div className="space-y-2 mb-4">
                                                <div className="flex items-center gap-2 text-sm text-gray-700">
                                                    <Phone size={14} style={{ color: '#6b7280' }} />
                                                    <span className="font-semibold">{donor.phone}</span>
                                                </div>
                                                <div className="flex items-center gap-2 text-sm text-gray-600">
                                                    <MapPin size={14} />
                                                    <span>{donor.place}, {donor.district}</span>
                                                </div>
                                            </div>

                                            {/* Additional Members */}
                                            {donor.additional_members && donor.additional_members.length > 0 && (
                                                <div className="p-3 bg-gray-50 rounded-lg mb-4">
                                                    <p className="text-xs text-gray-500 font-semibold mb-2">Also available:</p>
                                                    {donor.additional_members.map((m, i) => (
                                                        <div key={i} className="flex items-center gap-2 text-sm">
                                                            <span className="font-medium">{m.name}</span>
                                                            <span style={{ padding: '1px 6px', background: '#fee2e2', color: '#dc2626', borderRadius: '50px', fontSize: '11px', fontWeight: 'bold' }}>{m.blood_group}</span>
                                                            <span className="text-gray-400">Age {m.age}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}

                                            {/* Action Buttons */}
                                            <div className="flex gap-3 border-t pt-4">
                                                <a
                                                    href={`tel:${donor.phone}`}
                                                    style={{
                                                        flex: 1,
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        gap: '6px',
                                                        padding: '10px',
                                                        background: '#22c55e',
                                                        color: '#fff',
                                                        borderRadius: '8px',
                                                        fontWeight: '600',
                                                        textDecoration: 'none',
                                                        fontSize: '14px'
                                                    }}
                                                >
                                                    <Phone size={15} /> Call Now
                                                </a>
                                                <button
                                                    onClick={() => handleSelectDonor(donor.donor_id)}
                                                    disabled={selectingDonorId === donor.donor_id}
                                                    style={{
                                                        flex: 1,
                                                        padding: '10px',
                                                        background: selectingDonorId === donor.donor_id ? '#9ca3af' : '#3b82f6',
                                                        color: '#fff',
                                                        border: 'none',
                                                        borderRadius: '8px',
                                                        fontWeight: '600',
                                                        cursor: selectingDonorId === donor.donor_id ? 'not-allowed' : 'pointer',
                                                        fontSize: '14px'
                                                    }}
                                                >
                                                    {selectingDonorId === donor.donor_id ? 'Selecting...' : '✓ Select Donor'}
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            );

        // ===== ORGAN BANK SEARCH (Hospital Organs) =====
        case 'Organ Search':
            const handleOrganBankSearch = async () => {
                setOrganSearchLoading(true);
                setOrganSearchDone(false);
                try {
                    const params = new URLSearchParams();
                    if (organSearchBloodGroup) params.append('blood_group', organSearchBloodGroup);
                    if (organSearchOrganType) params.append('organ_type', organSearchOrganType);
                    if (organSearchDistrict) params.append('district', organSearchDistrict);
                    const res = await api.get('/hospital/inventory/organs/search?' + params.toString());
                    if (res.success) setOrganSearchResults(res.data || []);
                    else setOrganSearchResults([]);
                } catch { setOrganSearchResults([]); }
                finally { setOrganSearchLoading(false); setOrganSearchDone(true); }
            };

            const handleOrganBankRequest = async (organId) => {
                if (!window.confirm('Send a request for this organ to the hospital?')) return;
                setOrganRequestingId(organId);
                try {
                    const res = await api.post('/hospital/inventory/organs/request', { organ_id: organId });
                    alert(res.message || 'Request sent!');
                    fetchDashboardData(); // refresh myOrganRequests badge
                } catch (err) {
                    alert(err?.response?.data?.message || 'Failed to send request.');
                } finally { setOrganRequestingId(null); }
            };

            const ORGAN_TYPES_LIST = ['Heart', 'Kidney', 'Liver', 'Lungs', 'Pancreas', 'Cornea', 'Bone Marrow', 'Small Intestine', 'Skin Tissue'];

            return (
                <div className="section-content animate-fade-in">
                    <div className="card mb-6" style={{ borderLeft: '4px solid #ec4899', background: 'linear-gradient(135deg, #fff0f6, #fff)' }}>
                        <h1 style={{ margin: '0 0 4px' }}>🫀 Organ Bank Search</h1>
                        <p style={{ color: '#64748b', margin: '0 0 20px', fontSize: 14 }}>Search available organs registered by hospitals. Filter by type, blood group, or district.</p>

                        <div className="grid-2" style={{ gap: 16, marginBottom: 16 }}>
                            <div className="form-group">
                                <label style={{ fontWeight: 600 }}>Organ Type</label>
                                <select className="form-control" value={organSearchOrganType} onChange={e => setOrganSearchOrganType(e.target.value)}>
                                    <option value="">All Organs</option>
                                    {ORGAN_TYPES_LIST.map(o => <option key={o} value={o}>{o}</option>)}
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
                            onClick={handleOrganBankSearch}
                            disabled={organSearchLoading}
                        >
                            <Search size={18} />
                            {organSearchLoading ? 'Searching...' : 'Search Organs'}
                        </button>
                    </div>

                    {organSearchDone && (
                        <div>
                            <p style={{ color: '#64748b', marginBottom: 16, fontWeight: 600 }}>
                                {organSearchResults.length === 0 ? 'No matching organs found.' : `${organSearchResults.length} matching organ(s) found:`}
                            </p>
                            {organSearchResults.map(organ => (
                                <div key={organ._id} className="card" style={{ marginBottom: 20, border: '1.5px solid #fce7f3', borderLeft: '5px solid #ec4899' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
                                        <div>
                                            <h3 style={{ margin: 0 }}>🫀 {(organ.organs || []).join(', ')}</h3>
                                            <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 13 }}>Added by: <strong>{organ.hospital_name || '-'}</strong></p>
                                        </div>
                                        <span style={{ background: 'linear-gradient(135deg, #7c3aed, #6d28d9)', color: '#fff', padding: '4px 14px', borderRadius: 50, fontWeight: 700, fontSize: 14 }}>{organ.bloodGroup}</span>
                                    </div>

                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 10, marginBottom: 16 }}>
                                        {[
                                            { label: 'Donor Name', value: organ.fullName },
                                            { label: 'Blood Group', value: organ.bloodGroup },
                                            { label: 'District', value: organ.district },
                                            { label: 'Place', value: organ.place },
                                            { label: 'Age', value: organ.age },
                                            { label: 'Weight', value: organ.weight ? organ.weight + ' kg' : '-' },
                                            { label: 'Hospital Phone', value: organ.hospital_phone || '-' },
                                            { label: 'Hospital Email', value: organ.hospital_email || '-' },
                                            { label: 'Emergency Contact', value: organ.emergencyContactName ? `${organ.emergencyContactName} (${organ.emergencyContactPhone})` : '-' },
                                            { label: 'Added On', value: organ.created_at ? new Date(organ.created_at).toLocaleDateString() : '-' },
                                        ].map(item => (
                                            <div key={item.label} style={{ background: '#f8fafc', borderRadius: 10, padding: '10px 14px', border: '1px solid #e2e8f0' }}>
                                                <p style={{ margin: 0, fontSize: 10, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{item.label}</p>
                                                <p style={{ margin: '4px 0 0', fontSize: 13, fontWeight: 600, color: '#1e293b' }}>{item.value || '-'}</p>
                                            </div>
                                        ))}
                                    </div>

                                    <button
                                        className="primary-btn"
                                        style={{ background: organRequestingId === organ._id ? '#94a3b8' : 'linear-gradient(135deg, #ec4899, #be185d)', display: 'flex', alignItems: 'center', gap: 8, padding: '10px 22px' }}
                                        onClick={() => handleOrganBankRequest(organ._id)}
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

        // ===== ACCEPTED ORGAN DONATION =====
        case 'Accepted Organ Donation':
            return (
                <div className="section-content animate-fade-in">
                    <div className="card" style={{ marginBottom: 24, background: 'linear-gradient(135deg, #f0fdf4, #dcfce7)', border: '1.5px solid #bbf7d0' }}>
                        <h1 style={{ margin: '0 0 4px', color: '#065f46' }}>❤️ My Organ Requests</h1>
                        <p style={{ color: '#6b7280', margin: 0, fontSize: 14 }}>Track all your organ requests and their current status from the hospital.</p>
                    </div>

                    {myOrganRequests.length === 0 ? (
                        <div className="card" style={{ textAlign: 'center', padding: 60 }}>
                            <Heart size={48} style={{ color: '#e2e8f0', marginBottom: 12 }} />
                            <h3 style={{ color: '#94a3b8' }}>No Organ Requests Yet</h3>
                            <p style={{ color: '#cbd5e1', fontSize: 14 }}>Search organs and send requests - they will appear here.</p>
                            <button className="primary-btn" style={{ margin: '16px auto 0', background: 'linear-gradient(135deg, #ec4899, #be185d)' }} onClick={() => setActiveTab('Organ Search')}>
                                🫀 Search Organs
                            </button>
                        </div>
                    ) : myOrganRequests.map(req => {
                        const statusColor = req.status === 'Pending' ? '#f59e0b' : req.status === 'Accepted' ? '#10b981' : req.status === 'Completed' ? '#6366f1' : '#ef4444';
                        const statusBg = req.status === 'Pending' ? '#fef3c7' : req.status === 'Accepted' ? '#d1fae5' : req.status === 'Completed' ? '#ede9fe' : '#fee2e2';
                        const statusText = req.status === 'Pending' ? '#b45309' : req.status === 'Accepted' ? '#065f46' : req.status === 'Completed' ? '#4338ca' : '#b91c1c';
                        return (
                            <div key={req._id} className="card" style={{ marginBottom: 20, borderLeft: `5px solid ${statusColor}` }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, marginBottom: 18 }}>
                                    <div>
                                        <h3 style={{ margin: 0 }}>🫀 {(req.organs_requested || []).join(', ') || '-'}</h3>
                                        <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 13 }}>Donor: <strong>{req.organ_donor_name || '-'}</strong> · Blood: <strong>{req.organ_blood_group || '-'}</strong></p>
                                        <p style={{ margin: '2px 0 0', color: '#94a3b8', fontSize: 12 }}>Requested: {req.created_at ? new Date(req.created_at).toLocaleString() : '-'}</p>
                                    </div>
                                    <span style={{ padding: '5px 16px', borderRadius: 50, fontWeight: 700, fontSize: 13, background: statusBg, color: statusText }}>{req.status}</span>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 12 }}>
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

                                {req.status === 'Completed' && req.completed_at && (
                                    <div style={{ marginTop: 12, background: '#ede9fe', borderRadius: 10, padding: '10px 16px', border: '1px solid #c4b5fd', display: 'flex', alignItems: 'center', gap: 10 }}>
                                        <CheckCircle2 size={18} style={{ color: '#7c3aed', flexShrink: 0 }} />
                                        <p style={{ margin: 0, color: '#4c1d95', fontSize: 13, fontWeight: 600 }}>Donation completed on <strong>{new Date(req.completed_at).toLocaleString()}</strong></p>
                                    </div>
                                )}
                                {req.status === 'Accepted' && (
                                    <div style={{ marginTop: 12, background: '#d1fae5', borderRadius: 10, padding: '10px 16px', border: '1px solid #6ee7b7' }}>
                                        <p style={{ margin: 0, color: '#065f46', fontSize: 13, fontWeight: 600 }}>✅ Your request has been <strong>Accepted</strong>! Please contact the hospital using the details above to proceed.</p>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            );

        // ===== SELECTED DONORS SECTION =====
        case 'Selected Donors':
            return (
                <div className="section-content animate-fade-in">
                    <div className="flex-between mb-6">
                        <div>
                            <h1 className="m-0">My Selected Donors</h1>
                            <p className="text-gray-500 m-0 mt-1">Active blood &amp; organ donor selections and their acceptance status</p>
                        </div>
                        <button className="secondary-btn" onClick={fetchSelectedDonors} disabled={selectedDonorsLoading}>
                            {selectedDonorsLoading ? 'Refreshing...' : '🔄 Refresh'}
                        </button>
                    </div>

                    {selectedDonorsLoading ? (
                        <div className="flex-center h-40"><div className="loader"></div></div>
                    ) : selectedDonors.length === 0 ? (
                        <div className="card text-center py-20">
                            <Users size={48} className="text-gray-300 mx-auto mb-4" />
                            <h3 className="text-gray-400">No active donor selections</h3>
                            <p className="text-gray-400 text-sm">Use Blood Search or Organ Search to find and select donors.</p>
                            <div className="flex gap-3 justify-center mt-6">
                                <button className="primary-btn" style={{ background: '#dc2626' }} onClick={() => setActiveTab('Blood Search')}>Blood Search</button>
                                <button className="primary-btn" style={{ background: '#7c3aed' }} onClick={() => setActiveTab('Organ Search')}>Organ Search</button>
                            </div>
                        </div>
                    ) : (
                        <div className="grid-2 gap-6">
                            {selectedDonors.map(sel => {
                                const statusColor = sel.status === 'pending' ? '#f97316' : sel.status === 'accepted' ? '#3b82f6' : '#22c55e';
                                const statusBg = sel.status === 'pending' ? '#fff7ed' : sel.status === 'accepted' ? '#eff6ff' : '#f0fdf4';
                                const isOrgan = sel.type === 'organ';
                                return (
                                    <div key={sel._id} className="card" style={{ borderLeft: `4px solid ${isOrgan ? '#7c3aed' : '#dc2626'}` }}>
                                        <div className="flex justify-between items-start mb-3">
                                            <div>
                                                <div className="flex items-center gap-2 mb-1">
                                                    <h3 className="m-0 font-bold text-gray-800">{sel.donor_name}</h3>
                                                    <span style={{ padding: '2px 8px', borderRadius: '50px', fontSize: '11px', fontWeight: '700', background: isOrgan ? '#ede9fe' : '#fee2e2', color: isOrgan ? '#6d28d9' : '#dc2626' }}>
                                                        {isOrgan ? '🫀 Organ' : '🩸 Blood'}
                                                    </span>
                                                </div>
                                                <p className="text-sm text-gray-500 m-0 flex items-center gap-1">
                                                    <Phone size={12} /> {sel.donor_phone}
                                                </p>
                                            </div>
                                            <span style={{ padding: '3px 12px', borderRadius: '50px', fontWeight: 'bold', fontSize: '12px', background: statusBg, color: statusColor, textTransform: 'capitalize' }}>
                                                {sel.status}
                                            </span>
                                        </div>

                                        <div className="p-3 bg-gray-50 rounded-lg mb-3 space-y-1">
                                            {isOrgan && sel.organ_type && (
                                                <p className="text-sm text-gray-700 m-0 font-semibold">🫀 {sel.organ_type}</p>
                                            )}
                                            {!isOrgan && sel.blood_group && (
                                                <p className="text-sm font-bold text-red-600 m-0">🩸 {sel.blood_group}</p>
                                            )}
                                            {sel.district && <p className="text-sm text-gray-600 m-0 flex items-center gap-1"><MapPin size={13} /> {sel.district}</p>}
                                            <p className="text-xs text-gray-400 m-0">Requested: {sel.created_at ? new Date(sel.created_at).toLocaleDateString() : 'N/A'}</p>
                                        </div>

                                        <div className="flex gap-2 border-t pt-3">
                                            {sel.status === 'accepted' && (
                                                <button
                                                    className="primary-btn flex-1 text-sm"
                                                    style={{ background: '#22c55e', padding: '8px' }}
                                                    onClick={async () => {
                                                        try {
                                                            await api.put('/receiver/update-donation-status', { match_id: sel._id, status: 'completed' });
                                                            fetchSelectedDonors();
                                                        } catch (err) { alert('Failed to mark complete.'); }
                                                    }}
                                                >
                                                    ✅ Mark Complete
                                                </button>
                                            )}
                                            {sel.status === 'completed' && (
                                                <div className="flex-1 text-center py-2 text-green-600 font-semibold text-sm">✅ Completed</div>
                                            )}
                                            {sel.status === 'pending' && (
                                                <div className="flex-1 text-center py-2 text-orange-500 font-semibold text-sm">⏳ Awaiting donor acceptance</div>
                                            )}
                                            <a href={`tel:${sel.donor_phone}`} className="secondary-btn text-center" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px', padding: '8px 12px', fontSize: '13px' }}>
                                                <Phone size={14} /> Call
                                            </a>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            );

        // ===== NEW: BLOOD HISTORY SECTION =====
        case 'Blood History':

            return (
                <div className="section-content animate-fade-in">
                    <h1>My Blood Request History</h1>
                    <p className="text-gray-500 mb-6">All blood donor selections and their current status, sorted by latest first.</p>

                    {bloodHistory.length === 0 ? (
                        <div className="card text-center py-20">
                            <History size={48} className="text-gray-300 mx-auto mb-4" />
                            <h3 className="text-gray-400">No blood history yet</h3>
                            <p className="text-gray-400 text-sm">When you select a donor from Blood Search, it will appear here.</p>
                            <button
                                className="primary-btn mt-4"
                                style={{ background: '#dc2626' }}
                                onClick={() => setActiveTab('Blood Search')}
                            >
                                Search Donors Now
                            </button>
                        </div>
                    ) : (
                        <div className="card p-0 overflow-hidden">
                            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                <thead>
                                    <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e5e7eb' }}>
                                        <th style={{ padding: '14px 16px', textAlign: 'left', fontSize: '13px', color: '#6b7280', fontWeight: '600' }}>Donor</th>
                                        <th style={{ padding: '14px 16px', textAlign: 'left', fontSize: '13px', color: '#6b7280', fontWeight: '600' }}>Phone</th>
                                        <th style={{ padding: '14px 16px', textAlign: 'left', fontSize: '13px', color: '#6b7280', fontWeight: '600' }}>Blood Group</th>
                                        <th style={{ padding: '14px 16px', textAlign: 'left', fontSize: '13px', color: '#6b7280', fontWeight: '600' }}>District</th>
                                        <th style={{ padding: '14px 16px', textAlign: 'left', fontSize: '13px', color: '#6b7280', fontWeight: '600' }}>Date</th>
                                        <th style={{ padding: '14px 16px', textAlign: 'left', fontSize: '13px', color: '#6b7280', fontWeight: '600' }}>Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {bloodHistory.map((item, idx) => {
                                        const statusColor = item.status === 'pending' ? '#f97316' : item.status === 'accepted' ? '#3b82f6' : '#22c55e';
                                        const statusBg = item.status === 'pending' ? '#fff7ed' : item.status === 'accepted' ? '#eff6ff' : '#f0fdf4';
                                        return (
                                            <tr key={item._id} style={{ borderBottom: '1px solid #f3f4f6', background: idx % 2 === 0 ? '#fff' : '#fafafa' }}>
                                                <td style={{ padding: '14px 16px', fontWeight: '500' }}>{item.donor_name}</td>
                                                <td style={{ padding: '14px 16px' }}>
                                                    <a href={`tel:${item.donor_phone}`} style={{ color: '#22c55e', fontWeight: '600', textDecoration: 'none' }}>
                                                        📞 {item.donor_phone}
                                                    </a>
                                                </td>
                                                <td style={{ padding: '14px 16px' }}>
                                                    <span style={{ fontWeight: 'bold', color: '#dc2626' }}>{item.blood_group}</span>
                                                </td>
                                                <td style={{ padding: '14px 16px', color: '#6b7280' }}>{item.district}</td>
                                                <td style={{ padding: '14px 16px', color: '#9ca3af', fontSize: '13px' }}>
                                                    {item.created_at ? new Date(item.created_at).toLocaleDateString() : 'N/A'}
                                                </td>
                                                <td style={{ padding: '14px 16px' }}>
                                                    <span style={{
                                                        padding: '3px 10px',
                                                        borderRadius: '50px',
                                                        fontWeight: '600',
                                                        fontSize: '12px',
                                                        background: statusBg,
                                                        color: statusColor,
                                                        textTransform: 'capitalize'
                                                    }}>
                                                        {item.status}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            );

        case 'Donate Blood / Organ':
            return (
                <div className="section-content animate-fade-in">
                    {/* Header Section */}
                    <div className="flex-between mb-8 items-start">
                        <div>
                            <h1 className="m-0 text-3xl font-black text-slate-800">Registration Hub</h1>
                            <p className="text-gray-500 mt-2 max-w-lg">Complete the medical oversight wizard to register yourself or a family member as a donor. Your privacy and safety are our priority.</p>
                        </div>
                        <div className="donor-type-toggle">
                            <button className={`toggle-btn ${!isAddingSubProfile ? 'active' : ''}`} onClick={() => handleDonorTypeToggle('self')}>Personal Blood Type</button>
                            <button className={`toggle-btn ${isAddingSubProfile ? 'active' : ''}`} onClick={() => handleDonorTypeToggle('sub')}>Family Member Profile</button>
                        </div>
                    </div>

                    {/* Stepper Logic */}
                    <div className="wizard-stepper mb-10">
                        {[1, 2, 3, 4].map(step => (
                            <div key={step} className={`step ${wizardStep >= step ? 'active' : ''} ${wizardStep > step ? 'completed' : ''}`}>
                                <div className="step-circle">{wizardStep > step ? '✓' : step}</div>
                                <div className="step-label">{['Details', 'Health', 'Eligibility', 'Confirm'][step - 1]}</div>
                            </div>
                        ))}
                    </div>

                    {/* Step content */}
                    <div className="wizard-container card shadow-xl border-t-4 border-blue-600">
                        {wizardStep === 1 && (
                            <div className="animate-slide-up">
                                <h2 className="flex items-center gap-3 mb-6"><div className="p-2 bg-blue-100 text-blue-600 rounded-lg"><User size={24} /></div> Contact & Location Details</h2>
                                <div className="grid-2 gap-8">
                                    <div className="form-grid-stack">
                                        <div className="form-group">
                                            <label>Full Legal Name</label>
                                            <input type="text" name="fullName" value={formData.fullName} onChange={handleInputChange} className={`wizard-input ${realTimeErrors.fullName ? 'border-red-500' : ''}`} placeholder="As per Identity Proof" />
                                            {realTimeErrors.fullName && <p style={{ color: 'red', fontSize: '0.75rem', marginTop: 4 }}>{realTimeErrors.fullName}</p>}
                                        </div>
                                        <div className="form-group">
                                            <label>Contact Mobile Number</label>
                                            <input type="tel" name="phone" value={formData.phone} onChange={handleInputChange} className={`wizard-input ${realTimeErrors.phone ? 'border-red-500' : ''}`} placeholder="+91 00000 00000" />
                                            {realTimeErrors.phone && <p style={{ color: 'red', fontSize: '0.75rem', marginTop: 4 }}>{realTimeErrors.phone}</p>}
                                        </div>
                                        <div className="grid-2 gap-4">
                                            <div className="form-group"><label>District</label><select name="district" value={formData.district} onChange={handleInputChange} className="wizard-input"><option value="">Select</option>{KERALA_DISTRICTS_LIST.map(d => <option key={d} value={d}>{d}</option>)}</select></div>
                                            <div className="form-group"><label>Blood Type</label><select name="bloodGroup" value={formData.bloodGroup} onChange={handleInputChange} className="wizard-input"><option value="">Select</option>{ALL_BLOOD_GROUPS.map(bg => <option key={bg} value={bg}>{bg}</option>)}</select></div>
                                        </div>
                                        <div className="form-group"><label>Permanent Residence Address</label><textarea name="address" value={formData.address} onChange={handleInputChange} className="wizard-input" rows="3"></textarea></div>
                                    </div>
                                    <div className="map-integration-box">
                                        <label className="mb-2 font-black uppercase text-[10px] tracking-widest text-slate-400">Geolocation Precision: Pin your current location</label>
                                        <div id="donate-map" className="map-viewport-mini border rounded-2xl overflow-hidden shadow-inner h-[300px]"></div>
                                        <p className="text-[10px] text-gray-400 mt-2 italic">Click on map to drop precise pin for emergency search optimization.</p>
                                    </div>
                                </div>
                                <button className="primary-btn w-full mt-10 py-4 text-xl font-black flex items-center justify-center gap-3 rounded-2xl group shadow-lg shadow-blue-100" onClick={handleWizardNext}>Next Medical Phase <ChevronRight className="group-hover:translate-x-1 transition-transform" /></button>
                            </div>
                        )}

                        {wizardStep === 2 && (
                            <div className="animate-slide-up max-w-2xl mx-auto">
                                <h2 className="flex items-center gap-3 mb-6"><div className="p-2 bg-red-100 text-red-600 rounded-lg"><Activity size={24} /></div> Health & Medical Declaration</h2>
                                <div className="medical-declaration-grid">
                                    <div className="form-group checkbox-card">
                                        <label className="flex items-center gap-4 cursor-pointer p-6 border rounded-2xl transition-all hover:bg-slate-50">
                                            <input type="checkbox" name="hasHealthIssues" checked={formData.hasHealthIssues} onChange={handleInputChange} className="w-6 h-6 rounded-lg accent-red-600" />
                                            <div className="flex-1">
                                                <span className="font-bold text-slate-800 block">Chronic Medical Conditions?</span>
                                                <span className="text-sm text-gray-500">Includes Heart Disease, Diabetes, BP, or infectious diseases.</span>
                                            </div>
                                        </label>
                                    </div>

                                    {formData.hasHealthIssues && (
                                        <div className="form-group mt-6 animate-fade-in shadow-inner p-4 bg-slate-50 rounded-2xl border border-slate-200">
                                            <label className="font-bold text-red-600 mb-2 block text-xs uppercase">Please specify medical details</label>
                                            <textarea name="healthIssueDetails" value={formData.healthIssueDetails} onChange={handleInputChange} className="wizard-input w-full bg-white border-2 border-slate-200 focus:border-red-500 rounded-xl p-4 transition-all" rows="4" placeholder="Mention medications, surgery history, etc."></textarea>
                                        </div>
                                    )}

                                    <div className="grid-2 gap-4 mt-8">
                                        <div className="form-group"><label>Age (Years)</label><input type="number" name="age" value={formData.age} onChange={handleInputChange} className="wizard-input" placeholder="Minimum 18" /></div>
                                        <div className="form-group"><label>Body Weight (kg)</label><input type="number" name="weight" value={formData.weight} onChange={handleInputChange} className="wizard-input" placeholder="Minimum 45kg" /></div>
                                    </div>
                                </div>
                                <div className="flex gap-4 mt-12">
                                    <button className="secondary-btn flex-1 py-4 text-lg font-black rounded-2xl border-2" onClick={() => setWizardStep(1)}>Go Back</button>
                                    <button className="primary-btn flex-[2] py-4 text-lg font-black rounded-2xl shadow-xl shadow-blue-100" onClick={handleWizardNext}>Continue Validation</button>
                                </div>
                            </div>
                        )}

                        {wizardStep === 3 && (
                            <div className="animate-slide-up max-w-2xl mx-auto">
                                <h2 className="flex items-center gap-3 mb-6"><div className="p-2 bg-green-100 text-green-600 rounded-lg"><ShieldCheck size={24} /></div> Eligibility & Identity Verification</h2>
                                <div className="space-y-6">
                                    <div className="bg-blue-50 border-l-4 border-blue-500 p-6 rounded-r-2xl">
                                        <h4 className="flex items-center gap-2 m-0 text-blue-800 font-bold mb-2"><Info size={18} /> Documentation Requirement</h4>
                                        <p className="text-sm text-blue-700 m-0">To ensure medical safety and system integrity, we require a scan of your Government Issued Identity Proof (Aadhar, License, or Passport).</p>
                                    </div>

                                    <div className="id-upload-zone p-10 border-4 border-dashed rounded-3xl text-center group transition-all hover:bg-slate-50 hover:border-blue-400 relative">
                                        <input type="file" name="idProof" onChange={handleInputChange} className="absolute inset-0 opacity-0 cursor-pointer z-10" />
                                        {formData.idProof ? (
                                            <div className="flex flex-col items-center">
                                                <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mb-4 animate-bounce"><CheckCircle2 size={32} /></div>
                                                <span className="font-black text-slate-800 text-lg">{formData.idProof.name}</span>
                                                <span className="text-sm text-gray-400 mt-1 uppercase font-bold tracking-widest">Document Secured Successfully</span>
                                            </div>
                                        ) : (
                                            <div className="flex flex-col items-center">
                                                <Camera size={56} className="text-gray-300 mb-4 group-hover:text-blue-500 transition-colors" />
                                                <span className="text-xl font-black text-slate-800">Upload Identity Proof</span>
                                                <span className="text-sm text-gray-500 mt-2">Drag & Drop or click to browse</span>
                                            </div>
                                        )}
                                    </div>

                                    <div className="form-group mt-8">
                                        <label className="font-bold text-slate-600 mb-2 block">Last Donation Date</label>
                                        <input type="date" name="lastDonationDate" value={formData.lastDonationDate} onChange={handleInputChange} className="wizard-input" />
                                        <p className="text-xs text-gray-400 mt-2">Leave blank if this is your first time donating blood.</p>
                                    </div>
                                </div>
                                <div className="flex gap-4 mt-12">
                                    <button className="secondary-btn flex-1 py-4 text-lg font-black rounded-2xl border-2" onClick={() => setWizardStep(2)}>Go Back</button>
                                    <button className="primary-btn flex-[2] py-4 text-lg font-black rounded-2xl shadow-xl shadow-blue-100" onClick={handleWizardNext}>Confirm Details</button>
                                </div>
                            </div>
                        )}

                        {wizardStep === 4 && (
                            <div className="animate-slide-up max-w-2xl mx-auto">
                                <h2 className="flex items-center gap-3 mb-6"><div className="p-2 bg-purple-100 text-purple-600 rounded-lg"><FileText size={24} /></div> Final Consent & Verification</h2>

                                <div className="summary-card bg-slate-50 rounded-3xl p-8 mb-8 border border-slate-200">
                                    <div className="flex justify-between items-start border-b border-slate-200 pb-4 mb-4">
                                        <div>
                                            <span className="text-[10px] font-black uppercase text-blue-600 tracking-widest">Primary Donor</span>
                                            <h3 className="m-0 text-2xl font-black text-slate-800">{formData.fullName}</h3>
                                        </div>
                                        <div className="text-right">
                                            <span className="text-[10px] font-black uppercase text-red-600 tracking-widest">Blood Type</span>
                                            <div className="text-3xl font-black text-red-600">{formData.bloodGroup}</div>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-6">
                                        <div><span className="text-[9px] font-black uppercase text-gray-400 block tracking-widest mb-1">District</span><span className="font-bold text-slate-700">{formData.district}</span></div>
                                        <div><span className="text-[9px] font-black uppercase text-gray-400 block tracking-widest mb-1">Place</span><span className="font-bold text-slate-700">{formData.place}</span></div>
                                        <div><span className="text-[9px] font-black uppercase text-gray-400 block tracking-widest mb-1">Health Status</span><span className={`font-bold ${formData.hasHealthIssues ? 'text-red-600' : 'text-green-600'}`}>{formData.hasHealthIssues ? 'Medical History Reported' : 'Good Health'}</span></div>
                                        <div><span className="text-[9px] font-black uppercase text-gray-400 block tracking-widest mb-1">ID Verified</span><span className="font-bold text-slate-700">{formData.idProof ? 'Document Ready' : 'Pending'}</span></div>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    <label className="flex items-center gap-4 cursor-pointer p-5 bg-white border-2 border-slate-100 rounded-2xl transition-all hover:border-blue-400">
                                        <input type="checkbox" name="vitalsConfirmed" checked={formData.vitalsConfirmed} onChange={handleInputChange} className="w-6 h-6 rounded-lg accent-blue-600" />
                                        <span className="text-sm font-bold text-slate-700">I confirm my health vitals are normal (Weight &gt; 45kg, No active illness).</span>
                                    </label>
                                    <label className="flex items-center gap-4 cursor-pointer p-5 bg-white border-2 border-slate-100 rounded-2xl transition-all hover:border-blue-400">
                                        <input type="checkbox" name="consent" checked={formData.consent} onChange={handleInputChange} className="w-6 h-6 rounded-lg accent-blue-600" />
                                        <span className="text-sm font-bold text-slate-700">I voluntarily consent to donate my blood/organs for patients in need.</span>
                                    </label>
                                </div>

                                <div className="flex gap-4 mt-12">
                                    <button className="secondary-btn flex-1 py-4 text-lg font-black rounded-2xl border-2" onClick={() => setWizardStep(3)}>Back</button>
                                    <button className="primary-btn flex-[2] py-4 text-xl font-black rounded-2xl shadow-xl shadow-green-200" style={{ background: '#059669' }} onClick={handleWizardSubmit} disabled={bgSaving}>{bgSaving ? 'Submitting Registration...' : '✓ Complete Registration'}</button>
                                </div>
                                <p className="text-[10px] text-center text-gray-400 mt-6 max-w-xs mx-auto">By completing registration, you agree to be contacted by verified medical facilities and patients during emergencies.</p>
                            </div>
                        )}
                    </div>
                </div>
            );

        case 'Profile':
            return (
                <div className="section-content animate-fade-in py-6">
                    <div style={{ maxWidth: 900, margin: '0 auto' }}>
                        {/* Header */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 }}>
                            <div>
                                <h1 style={{ margin: 0, fontSize: '1.6rem', fontWeight: 900, color: '#1e293b' }}>My Profile</h1>
                                <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: '0.875rem' }}>View your personal details, photo, and documents</p>
                            </div>
                            <button
                                onClick={() => setActiveTab('Settings')}
                                style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#2563eb', color: '#fff', border: 'none', borderRadius: 10, padding: '10px 20px', fontWeight: 700, fontSize: '0.875rem', cursor: 'pointer' }}
                            >
                                <Settings size={16} /> Edit in Settings
                            </button>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 24 }}>
                            {/* Left: Photos */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                                {/* Profile Photo */}
                                <div className="card" style={{ textAlign: 'center', padding: '24px 20px' }}>
                                    <div style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', color: '#94a3b8', marginBottom: 16 }}>Profile Photo</div>
                                    <div style={{ width: 100, height: 100, borderRadius: '50%', margin: '0 auto 16px', overflow: 'hidden', background: 'linear-gradient(135deg, #2563eb, #1e40af)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        {profilePhotoPath ? (
                                            <img
                                                src={buildUrl(profilePhotoPath)}
                                                alt="Profile"
                                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                            />
                                        ) : (
                                            <span style={{ color: '#fff', fontWeight: 900, fontSize: '2rem' }}>
                                                {profileForm.fullName ? profileForm.fullName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() : (user?.full_name ? user.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() : 'U')}
                                            </span>
                                        )}
                                    </div>
                                    <div style={{ fontWeight: 700, fontSize: '1rem', color: '#1e293b' }}>{profileForm.fullName || user?.full_name || 'Receiver'}</div>
                                    <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: 4 }}>{user?.email}</div>
                                    {profilePhotoPath && (
                                        <button onClick={() => setShowProfilePicModal(true)}
                                            style={{ marginTop: 12, display: 'inline-flex', alignItems: 'center', gap: 5, background: '#eff6ff', color: '#2563eb', border: '1px solid #bfdbfe', borderRadius: 8, padding: '6px 14px', fontWeight: 600, fontSize: '0.78rem', cursor: 'pointer' }}>
                                            <Eye size={14} /> View Full Photo
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Right: Info */}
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
                                        { label: 'Role', value: 'Receiver', icon: ShieldCheck, color: '#2563eb' },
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
                                        This section is <strong>view-only</strong>. To update your details, visit <button onClick={() => setActiveTab('Settings')} style={{ background: 'none', border: 'none', color: '#2563eb', fontWeight: 700, cursor: 'pointer', padding: 0, fontSize: '0.8rem', textDecoration: 'underline' }}>Account Settings</button>.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            );
        case 'Request Blood':
            return (
                <div className="section-content animate-fade-in">
                    <div className="max-w-2xl mx-auto">
                        <h1>Request Blood Emergency</h1>
                        <p className="text-gray-500 mb-8">Create a request if you or your family members need blood urgently.</p>
                        <div className="card">
                            <div className="grid-2">
                                <div className="form-group">
                                    <label>Name</label>
                                    <input type="text" className="form-control" placeholder="Full name" value={requestForm.name} onChange={e => setRequestForm({ ...requestForm, name: sanitizeName(e.target.value) })} />
                                </div>
                                <div className="form-group">
                                    <label>Contact Number</label>
                                    <input type="tel" className="form-control" placeholder="Contact number" value={requestForm.phone} onChange={e => setRequestForm({ ...requestForm, phone: sanitizePhone(e.target.value) })} />
                                </div>
                            </div>

                            <div className="form-group">
                                <label>Address</label>
                                <textarea className="form-control" placeholder="Full address" value={requestForm.address} onChange={e => setRequestForm({ ...requestForm, address: e.target.value })}></textarea>
                            </div>

                            <div className="grid-2">
                                <div className="form-group">
                                    <label>Place</label>
                                    <input type="text" className="form-control" placeholder="Place / City" value={requestForm.place} onChange={e => setRequestForm({ ...requestForm, place: e.target.value })} />
                                </div>
                                <div className="form-group">
                                    <label>District</label>
                                    <select className="form-control" value={requestForm.district} onChange={e => setRequestForm({ ...requestForm, district: e.target.value })}>
                                        <option value="">Select District</option>
                                        {KERALA_DISTRICTS_LIST.map(d => <option key={d} value={d}>{d}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div className="grid-2">
                                <div className="form-group">
                                    <label>Blood Type Required</label>
                                    <select className="form-control" value={requestForm.bloodGroup} onChange={e => setRequestForm({ ...requestForm, bloodGroup: e.target.value })}>
                                        <option value="">Select Group</option>
                                        {ALL_BLOOD_GROUPS.map(bg => <option key={bg} value={bg}>{bg}</option>)}
                                    </select>
                                </div>
                                <div className="form-group">
                                    <label>Units Required</label>
                                    <input type="number" className="form-control" placeholder="Number of units" value={requestForm.units} onChange={e => setRequestForm({ ...requestForm, units: e.target.value })} />
                                </div>
                            </div>

                            <div className="form-group">
                                <label>Urgency Level</label>
                                <div className="flex gap-4">
                                    {['Normal', 'High', 'Critical'].map(lvl => (
                                        <label key={lvl} className="flex items-center gap-2">
                                            <input type="radio" name="urgency" value={lvl} checked={requestForm.urgency === lvl} onChange={e => setRequestForm({ ...requestForm, urgency: e.target.value })} /> {lvl}
                                        </label>
                                    ))}
                                </div>
                            </div>

                            <button className="primary-btn w-full mt-6 py-3 text-lg" onClick={handleRequestSubmit}>Send Request</button>
                        </div>
                    </div>
                </div>
            );
        case 'My Blood Requests':
            return (
                <div className="section-content animate-fade-in">

                    <div className="flex-between mb-6">
                        <div>
                            <h1 className="m-0">My Blood Requests</h1>
                            <p className="text-gray-500 m-0 mt-1">Track the status of your blood requests and chat with the acceptor.</p>
                        </div>
                        <button className="primary-btn flex text-sm" onClick={() => setActiveTab('Request Blood')}>
                            <PlusCircle size={14} className="mr-1" /> New Request
                        </button>
                    </div>

                    {myBloodRequests.length === 0 ? (
                        <div className="card text-center py-20">
                            <Heart size={48} className="text-gray-300 mx-auto mb-4" />
                            <h3 className="text-gray-400">No requests made</h3>
                            <p className="text-gray-400 text-sm">You haven't requested any blood yet.</p>
                        </div>
                    ) : (
                        <div className="grid gap-4">
                            {myBloodRequests.map(req => {
                                const isAccepted = req.status === 'Accepted' || req.status === 'Completed';
                                const borderColor = req.status === 'Pending' ? '#f59e0b' : req.status === 'Accepted' ? '#10b981' : '#3b82f6';
                                const badgeBg = req.status === 'Pending' ? '#fef3c7' : req.status === 'Accepted' ? '#d1fae5' : '#eff6ff';
                                const badgeColor = req.status === 'Pending' ? '#b45309' : req.status === 'Accepted' ? '#065f46' : '#1d4ed8';
                                return (
                                    <div key={req._id} className="card" style={{ borderLeft: `4px solid ${borderColor}`, padding: '20px 24px' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                                            <div style={{ flex: 1 }}>
                                                <h3 className="m-0 text-red-600">🩸 {req.blood_group} ({req.units || 1} units)</h3>
                                                <p className="text-sm text-gray-500 mt-1 mb-0">
                                                    District: <strong>{req.district || '-'}</strong> &nbsp;|&nbsp; Urgency: <strong>{req.urgency || 'Normal'}</strong>
                                                </p>
                                                <p className="text-xs text-gray-400 mt-1 mb-0">Submitted: {req.created_at ? new Date(req.created_at).toLocaleString() : 'N/A'}</p>
                                            </div>
                                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
                                                <span style={{ padding: '4px 14px', borderRadius: '50px', fontSize: '12px', fontWeight: 700, background: badgeBg, color: badgeColor }}>
                                                    {req.status}
                                                </span>
                                                {(req.status === 'Accepted' || req.status === 'accepted') && (
                                                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                                                        <button
                                                            onClick={() => setChatRequestId(req._id)}
                                                            className="vol-action-btn vol-btn-msg"
                                                            style={{ fontSize: '0.78rem' }}
                                                        >
                                                            💬 Chat &amp; View Details
                                                        </button>
                                                        {req.hospital_phone && (
                                                            <a href={`tel:${req.hospital_phone}`}
                                                                className="vol-action-btn vol-btn-call"
                                                                style={{ fontSize: '0.78rem', textDecoration: 'none' }}>
                                                                📞 Call
                                                            </a>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </div>


                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            );
        case 'Emergency Requests':
            return (
                <div className="section-content animate-fade-in">
                    <div className="flex-between mb-6">
                        <h2 className="m-0">Active Emergencies</h2>
                        <button className="primary-btn bg-red-600" onClick={() => setActiveTab('Request Blood')}>Create Emergency SOS</button>
                    </div>
                    <div className="grid gap-4">
                        {emergencyReqs?.length > 0 ? emergencyReqs.map(req => (
                            <div key={req._id} className="card flex-between border-l-4 border-red-500 hover:shadow-lg transition-all">
                                <div className="flex gap-6 items-center">
                                    <div className="p-4 bg-red-100 text-red-600 rounded-xl"><AlertCircle size={32} /></div>
                                    <div>
                                        <h3 className="m-0 text-xl font-bold text-red-600">{req.urgency} Priority</h3>
                                        <p className="m-0 text-gray-700 font-semibold">{req.type === 'blood' ? `Blood Needed: ${req.blood_group}` : `Organ Needed: ${req.organ_type}`}</p>
                                        <p className="text-sm text-gray-500 mt-1 flex items-center gap-2"><Calendar size={14} /> Posted {new Date(req.created_at).toLocaleString()}</p>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <span className={`badge ${req.status} py-2 px-4 text-sm`}>{req.status}</span>
                                    <p className="text-xs text-blue-600 mt-2 font-bold">Scanning for Donors...</p>
                                </div>
                            </div>
                        )) : (
                            <div className="card text-center py-16 bg-gray-50 border-dashed">
                                <CheckCircle2 size={48} className="mx-auto text-green-500 mb-4" />
                                <h3>No Active Emergencies</h3>
                                <p className="text-gray-500">You don't have any outstanding critical requests.</p>
                            </div>
                        )}
                    </div>
                </div>
            );
        case 'Nearby Camps':
            return (
                <div className="section-content animate-fade-in">
                    <div className="flex items-center justify-between mb-6">
                        <div>
                            <h1 className="m-0">Nearby Blood Donation Camps</h1>
                            <p className="text-gray-500 m-0 mt-1">Find blood donation camps organised by hospitals near you.</p>
                        </div>
                    </div>

                    {/* District Filter */}
                    <div className="card mb-6" style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                        <Filter size={16} style={{ color: '#6b7280' }} />
                        <span style={{ fontWeight: 600, fontSize: 14, color: '#374151' }}>Filter by District:</span>
                        <select
                            className="form-control"
                            style={{ width: '220px', fontSize: '14px' }}
                            value={campDistrictFilter}
                            onChange={e => { setCampDistrictFilter(e.target.value); fetchNearbyCamps(e.target.value); }}
                        >
                            <option value="">All Districts</option>
                            {KERALA_DISTRICTS_LIST.map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                        {campDistrictFilter && (
                            <button className="text-sm text-red-600 hover:underline font-semibold" onClick={() => { setCampDistrictFilter(''); fetchNearbyCamps(''); }}>Clear</button>
                        )}
                        <span className="text-sm text-gray-400 ml-auto">{camps.length} camp(s) found</span>
                    </div>

                    {campsLoading ? (
                        <div className="flex-center h-48"><div className="loader"></div></div>
                    ) : camps.length === 0 ? (
                        <div className="card text-center py-20">
                            <Building2 size={48} className="text-gray-300 mx-auto mb-4" />
                            <h3 className="text-gray-400">No camps found</h3>
                            <p className="text-gray-400 text-sm">No active blood donation camps found. Try a different district or check back later.</p>
                        </div>
                    ) : (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 20 }}>
                            {camps.map(camp => (
                                <div key={camp._id} className="card" style={{ borderLeft: '4px solid #dc2626', transition: 'box-shadow 0.2s' }}>
                                    {/* Camp Header */}
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
                                        <div>
                                            <h3 style={{ margin: 0, color: '#dc2626', fontSize: 16, fontWeight: 700 }}>🏥 {camp.hospital_name || 'Hospital'}</h3>
                                            <p style={{ margin: '3px 0 0', color: '#6b7280', fontSize: 13 }}>{camp.hospital_district}</p>
                                        </div>
                                        <span style={{
                                            padding: '4px 12px', borderRadius: 50, fontSize: 12, fontWeight: 700,
                                            background: '#dcfce7', color: '#166534'
                                        }}>Active</span>
                                    </div>

                                    {/* Camp Details */}
                                    <div style={{ background: '#fafafa', borderRadius: 10, padding: '12px 14px', marginBottom: 14, display: 'grid', gap: 7 }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                            <Calendar size={13} style={{ color: '#dc2626', flexShrink: 0 }} />
                                            <span style={{ fontSize: 13, color: '#374151' }}>
                                                <strong>Dates:</strong> {new Date(camp.start_date).toLocaleDateString()} - {new Date(camp.end_date).toLocaleDateString()}
                                            </span>
                                        </div>
                                        {camp.hospital_phone && (
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                <Phone size={13} style={{ color: '#6b7280', flexShrink: 0 }} />
                                                <span style={{ fontSize: 13, color: '#374151' }}>{camp.hospital_phone}</span>
                                            </div>
                                        )}
                                        {camp.hospital_email && (
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                <Info size={13} style={{ color: '#6b7280', flexShrink: 0 }} />
                                                <span style={{ fontSize: 13, color: '#374151' }}>{camp.hospital_email}</span>
                                            </div>
                                        )}
                                        {camp.hospital_place && (
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                <MapPin size={13} style={{ color: '#6b7280', flexShrink: 0 }} />
                                                <span style={{ fontSize: 13, color: '#374151' }}>{camp.hospital_place}, {camp.hospital_district}</span>
                                            </div>
                                        )}
                                        {camp.hospital_address && (
                                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                                                <Building2 size={13} style={{ color: '#6b7280', flexShrink: 0, marginTop: 2 }} />
                                                <span style={{ fontSize: 13, color: '#374151' }}>{camp.hospital_address}</span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Actions */}
                                    <div style={{ display: 'flex', gap: 10 }}>
                                        {!camp.is_saved ? (
                                            <button
                                                onClick={() => handleSaveCamp(camp._id)}
                                                style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '10px', background: 'linear-gradient(135deg, #dc2626, #b91c1c)', color: '#fff', border: 'none', borderRadius: 8, fontWeight: 600, fontSize: 13, cursor: 'pointer' }}
                                            >
                                                <Bookmark size={15} /> Save Camp
                                            </button>
                                        ) : (
                                            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '10px', background: '#f0fdf4', color: '#166534', borderRadius: 8, fontWeight: 600, fontSize: 13 }}>
                                                <CheckCircle2 size={15} /> Saved
                                            </div>
                                        )}
                                        {camp.hospital_phone && (
                                            <a href={`tel:${camp.hospital_phone}`} style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '10px', background: '#22c55e', color: '#fff', borderRadius: 8, fontWeight: 600, textDecoration: 'none', fontSize: 13 }}>
                                                <Phone size={15} /> Call
                                            </a>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            );

        case 'Saved Camps':
            return (
                <div className="section-content animate-fade-in">
                    <div className="flex items-center justify-between mb-6">
                        <div>
                            <h1 className="m-0">Saved Camps</h1>
                            <p className="text-gray-500 m-0 mt-1">Your bookmarked blood donation camps.</p>
                        </div>
                        <button className="secondary-btn" onClick={fetchSavedCamps} disabled={savedCampsLoading}>
                            {savedCampsLoading ? 'Refreshing...' : '🔄 Refresh'}
                        </button>
                    </div>

                    {savedCampsLoading ? (
                        <div className="flex-center h-48"><div className="loader"></div></div>
                    ) : savedCamps.length === 0 ? (
                        <div className="card text-center py-20">
                            <Bookmark size={48} className="text-gray-300 mx-auto mb-4" />
                            <h3 className="text-gray-400">No saved camps</h3>
                            <p className="text-gray-400 text-sm">Browse Nearby Camps and save the ones you're interested in.</p>
                            <button className="primary-btn mx-auto mt-4" onClick={() => setActiveTab('Nearby Camps')}>Browse Camps</button>
                        </div>
                    ) : (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 20 }}>
                            {savedCamps.map(camp => (
                                <div key={camp._id} className="card" style={{ borderLeft: '4px solid #3b82f6' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
                                        <div>
                                            <h3 style={{ margin: 0, color: '#1d4ed8', fontSize: 16, fontWeight: 700 }}>🏥 {camp.hospital_name || 'Hospital'}</h3>
                                            <p style={{ margin: '3px 0 0', color: '#6b7280', fontSize: 13 }}>{camp.hospital_district}</p>
                                        </div>
                                        <span style={{ padding: '3px 10px', borderRadius: 50, fontSize: 11, fontWeight: 700, background: '#dbeafe', color: '#1e40af' }}>Saved</span>
                                    </div>

                                    <div style={{ background: '#f0f9ff', borderRadius: 10, padding: '12px 14px', marginBottom: 14, display: 'grid', gap: 7 }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                            <Calendar size={13} style={{ color: '#3b82f6', flexShrink: 0 }} />
                                            <span style={{ fontSize: 13, color: '#374151' }}>
                                                <strong>Dates:</strong> {new Date(camp.start_date).toLocaleDateString()} - {new Date(camp.end_date).toLocaleDateString()}
                                            </span>
                                        </div>
                                        {camp.hospital_phone && (
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                <Phone size={13} style={{ color: '#6b7280', flexShrink: 0 }} />
                                                <span style={{ fontSize: 13, color: '#374151' }}>{camp.hospital_phone}</span>
                                            </div>
                                        )}
                                        {camp.hospital_email && (
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                <Info size={13} style={{ color: '#6b7280', flexShrink: 0 }} />
                                                <span style={{ fontSize: 13, color: '#374151' }}>{camp.hospital_email}</span>
                                            </div>
                                        )}
                                        {camp.hospital_place && (
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                <MapPin size={13} style={{ color: '#6b7280', flexShrink: 0 }} />
                                                <span style={{ fontSize: 13, color: '#374151' }}>{camp.hospital_place}, {camp.hospital_district}</span>
                                            </div>
                                        )}
                                        {camp.hospital_address && (
                                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                                                <Building2 size={13} style={{ color: '#6b7280', flexShrink: 0, marginTop: 2 }} />
                                                <span style={{ fontSize: 13, color: '#374151' }}>{camp.hospital_address}</span>
                                            </div>
                                        )}
                                        {camp.saved_at && (
                                            <p style={{ margin: 0, fontSize: 11, color: '#9ca3af' }}>Saved on {new Date(camp.saved_at).toLocaleDateString()}</p>
                                        )}
                                    </div>

                                    <div style={{ display: 'flex', gap: 10 }}>
                                        {camp.hospital_phone && (
                                            <a href={`tel:${camp.hospital_phone}`} style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '10px', background: '#22c55e', color: '#fff', borderRadius: 8, fontWeight: 600, textDecoration: 'none', fontSize: 13 }}>
                                                <Phone size={15} /> Call Hospital
                                            </a>
                                        )}
                                        <button 
                                            onClick={() => handleUnsaveCamp(camp._id)}
                                            style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '10px', background: '#fee2e2', color: '#dc2626', border: '1.5px solid #fecaca', borderRadius: 8, fontWeight: 600, fontSize: 13, cursor: 'pointer' }}
                                        >
                                            <Trash2 size={15} /> Unsave
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            );

        case 'Pre-book Ambulance':
            const inpStyle = { width: '100%', padding: '10px 14px', border: '1.5px solid #e2e8f0', borderRadius: 10, background: '#f8fafc', fontSize: '0.9rem', outline: 'none', color: '#1e293b' };
            const lblStyle = { display: 'block', fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.05em', color: '#64748b', marginBottom: 6 };
            return (
                <div className="section-content animate-fade-in py-6">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
                        <div>
                            <h1 style={{ margin: 0, fontSize: '1.6rem', fontWeight: 900, color: '#1e293b' }}>Pre-book Ambulance</h1>
                            <p style={{ margin: '4px 0 0', color: '#64748b' }}>Schedule a non-emergency ambulance trip in advance.</p>
                        </div>
                        <button
                            onClick={() => { setShowPrebookForm(!showPrebookForm); closeMapPickerR(); }}
                            style={{ background: showPrebookForm ? '#f1f5f9' : '#2563eb', color: showPrebookForm ? '#64748b' : '#fff', border: 'none', padding: '10px 20px', borderRadius: 10, fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}
                        >
                            {showPrebookForm ? <><X size={16} /> Cancel</> : <><Plus size={16} /> New Booking</>}
                        </button>
                    </div>

                    {/* Info Banner */}
                    <div style={{ background: 'linear-gradient(135deg, #eff6ff, #dbeafe)', border: '1.5px solid #bfdbfe', borderRadius: 12, padding: '14px 18px', marginBottom: 24, display: 'flex', alignItems: 'center', gap: 14 }}>
                        <div style={{ background: '#2563eb', borderRadius: '50%', width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <Siren size={18} color="#fff" />
                        </div>
                        <div>
                            <div style={{ fontWeight: 700, color: '#1e40af', fontSize: '0.9rem' }}>How it works</div>
                            <div style={{ color: '#1e3a8a', fontSize: '0.82rem', marginTop: 2 }}>
                                Fill the form below and your request will be sent to <strong>all ambulance drivers in your district</strong>. The first available driver will confirm your booking.
                            </div>
                        </div>
                    </div>

                    {showPrebookForm && (
                        <div className="card shadow-sm border border-blue-200 mb-8" style={{ background: '#f8fafc' }}>
                            <h3 className="border-b" style={{ borderColor: '#bfdbfe', paddingBottom: 16, marginBottom: 20, color: '#1e40af', display: 'flex', alignItems: 'center', gap: 8 }}>
                                <CalendarClock size={20} /> Schedule your trip
                            </h3>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                                <div>
                                    <label style={lblStyle}>Patient Name *</label>
                                    <input style={inpStyle} placeholder="Full name" value={prebookForm.name} onChange={e => setPrebookForm({ ...prebookForm, name: e.target.value })} required />
                                </div>
                                <div>
                                    <label style={lblStyle}>Contact Number *</label>
                                    <input style={inpStyle} placeholder="Phone number" value={prebookForm.contact_number} onChange={e => setPrebookForm({ ...prebookForm, contact_number: e.target.value })} required />
                                </div>
                                <div>
                                    <label style={lblStyle}>Pickup Date *</label>
                                    <input style={inpStyle} type="date" min={new Date().toISOString().split('T')[0]} value={prebookForm.pickup_date} onChange={e => setPrebookForm({ ...prebookForm, pickup_date: e.target.value })} required />
                                </div>
                                <div>
                                    <label style={lblStyle}>Pickup Time *</label>
                                    <input style={inpStyle} type="time" value={prebookForm.pickup_time} onChange={e => setPrebookForm({ ...prebookForm, pickup_time: e.target.value })} required />
                                </div>
                                <div style={{ gridColumn: '1 / -1' }}>
                                    <label style={lblStyle}>Pickup Point *</label>
                                    <div style={{ display: 'flex', gap: 10 }}>
                                        <input style={{ ...inpStyle, flex: 1 }} placeholder="Enter pickup address" value={prebookForm.pickup_place} onChange={e => setPrebookForm({ ...prebookForm, pickup_place: e.target.value })} required />
                                        <button type="button" onClick={() => pickingMap === 'pickup' ? closeMapPickerR() : openMapPickerR('pickup')} style={{ background: pickingMap === 'pickup' ? '#2563eb' : '#eff6ff', color: pickingMap === 'pickup' ? '#fff' : '#2563eb', border: '1.5px solid #bfdbfe', borderRadius: 10, padding: '0 16px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
                                            <MapPin size={16} /> {pickingMap === 'pickup' ? 'Close Map' : 'Map Pin'}
                                        </button>
                                    </div>
                                </div>
                                {pickingMap === 'pickup' && (
                                    <div style={{ gridColumn: '1 / -1', borderRadius: 10, overflow: 'hidden', border: '1.5px solid #bfdbfe', height: 280 }} ref={mapRef}></div>
                                )}
                                <div style={{ gridColumn: '1 / -1' }}>
                                    <label style={lblStyle}>Drop Point *</label>
                                    <div style={{ display: 'flex', gap: 10 }}>
                                        <input style={{ ...inpStyle, flex: 1 }} placeholder="Enter drop hospital/place" value={prebookForm.drop_place} onChange={e => setPrebookForm({ ...prebookForm, drop_place: e.target.value })} required />
                                        <button type="button" onClick={() => pickingMap === 'drop' ? closeMapPickerR() : openMapPickerR('drop')} style={{ background: pickingMap === 'drop' ? '#2563eb' : '#eff6ff', color: pickingMap === 'drop' ? '#fff' : '#2563eb', border: '1.5px solid #bfdbfe', borderRadius: 10, padding: '0 16px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
                                            <MapPin size={16} /> {pickingMap === 'drop' ? 'Close Map' : 'Map Pin'}
                                        </button>
                                    </div>
                                </div>
                                {pickingMap === 'drop' && (
                                    <div style={{ gridColumn: '1 / -1', borderRadius: 10, overflow: 'hidden', border: '1.5px solid #bfdbfe', height: 280 }} ref={mapRef}></div>
                                )}
                                <div style={{ gridColumn: '1 / -1' }}>
                                    <label style={lblStyle}>Drop Address *</label>
                                    <input style={inpStyle} placeholder="Full address" value={prebookForm.drop_address} onChange={e => setPrebookForm({ ...prebookForm, drop_address: e.target.value })} required />
                                </div>
                                <div style={{ gridColumn: '1 / -1' }}>
                                    <label style={lblStyle}>Reason for booking (Optional)</label>
                                    <textarea style={{ ...inpStyle, minHeight: 80 }} placeholder="E.g. dialysis, hospital checkup..." value={prebookForm.need} onChange={e => setPrebookForm({ ...prebookForm, need: e.target.value })} />
                                </div>
                                <div style={{ gridColumn: '1 / -1', marginTop: 10 }}>
                                    <button onClick={submitPrebookFormR} disabled={prebookSubmitting} style={{ width: '100%', background: '#2563eb', color: '#fff', border: 'none', padding: '14px', borderRadius: 10, fontWeight: 800, fontSize: '1rem', cursor: prebookSubmitting ? 'not-allowed' : 'pointer' }}>
                                        {prebookSubmitting ? 'Submitting...' : '🚑 Send Pre-booking Request'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    <div>
                        <h2 style={{ fontSize: '1.2rem', color: '#1e293b', marginBottom: 16 }}>My Pre-bookings</h2>
                        {myPrebookings.length === 0 ? (
                            <div className="card text-center py-12 text-gray-400">
                                <BookMarked size={48} className="mx-auto mb-4 opacity-50" />
                                <p>No ambulance pre-bookings yet. Click "+ New Booking" to schedule one.</p>
                            </div>
                        ) : (
                            <div style={{ display: 'grid', gap: 16 }}>
                                {myPrebookings.map(pb => (
                                    <div key={pb._id} className="card shadow-sm" style={{ borderLeft: `5px solid ${pb.status === 'Confirmed' ? '#16a34a' : pb.status === 'Declined' ? '#ef4444' : '#2563eb'}` }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16, borderBottom: '1px solid #f1f5f9', paddingBottom: 16 }}>
                                            <div>
                                                <h4 style={{ margin: 0, fontSize: '1.05rem', color: '#1e293b' }}>
                                                    {pb.status === 'Confirmed' ? `🚑 ${pb.ambulance_name}` : pb.status === 'Pending' ? '⏳ Awaiting ambulance acceptance...' : `❌ ${pb.ambulance_name || 'Declined'}`}
                                                </h4>
                                                <span style={{ display: 'inline-block', marginTop: 6, fontSize: '0.75rem', fontWeight: 800, padding: '4px 12px', borderRadius: 20, background: pb.status === 'Confirmed' ? '#dcfce7' : pb.status === 'Declined' ? '#fee2e2' : '#eff6ff', color: pb.status === 'Confirmed' ? '#16a34a' : pb.status === 'Declined' ? '#dc2626' : '#2563eb' }}>
                                                    {pb.status}
                                                </span>
                                            </div>
                                            <div style={{ textAlign: 'right', fontSize: '0.85rem' }}>
                                                <div style={{ fontWeight: 700, color: '#334155' }}><CalendarClock size={14} style={{ display: 'inline', marginBottom: -2 }} /> {new Date(pb.pickup_date).toLocaleDateString()}</div>
                                                <div style={{ color: '#64748b', marginTop: 4 }}>Time: {pb.pickup_time}</div>
                                            </div>
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px 20px', fontSize: '0.85rem', color: '#475569' }}>
                                            <div><strong>Patient:</strong> {pb.name}</div>
                                            <div><strong>Contact:</strong> {pb.contact_number}</div>
                                            <div><strong>📍 Pickup:</strong> {pb.pickup_place}</div>
                                            <div><strong>🏥 Drop:</strong> {pb.drop_place}</div>
                                            {pb.need && <div style={{ gridColumn: '1 / -1' }}><strong>Reason:</strong> {pb.need}</div>}
                                        </div>
                                        {(pb.status === 'Pending' || pb.status === 'Confirmed') && (
                                            <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid #f1f5f9', display: 'flex', gap: 10 }}>
                                                {pb.status === 'Confirmed' && pb.ambulance_phone && (
                                                    <a href={`tel:${pb.ambulance_phone}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#16a34a', color: '#fff', padding: '8px 16px', borderRadius: 6, fontWeight: 700, fontSize: '0.8rem', textDecoration: 'none' }}>
                                                        <Phone size={14} /> Call Driver
                                                    </a>
                                                )}
                                                <button onClick={() => handleCancelPrebookR(pb._id)} style={{ background: '#f1f5f9', color: '#dc2626', border: '1px solid #fecaca', padding: '8px 16px', borderRadius: 6, fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer', display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                                                    <Trash2 size={14} /> Cancel Booking
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            );
        case 'Settings':
            return (
                <div className="section-content animate-fade-in py-6">
                    <div className="max-w-4xl mx-auto">
                        <h1 style={{ marginBottom: 6, fontSize: '1.6rem', fontWeight: 900, color: '#1e293b' }}>Account Settings</h1>
                        <p style={{ color: '#64748b', marginBottom: 28, fontSize: '0.875rem' }}>Manage your profile, documents, and account security.</p>

                        {/* ── Profile Picture ── */}
                        <div className="card shadow-sm p-6 border border-slate-100 mb-6">
                            <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: 4, color: '#1e293b', display: 'flex', alignItems: 'center', gap: 8 }}>
                                <Camera size={18} color="#2563eb" /> Profile Picture
                            </h3>
                            <p className="text-gray-500 text-sm mb-5">View your current profile picture or upload a new one.</p>

                            {/* Current preview */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: 20, background: '#f8fafc', borderRadius: 12, padding: '16px 20px', marginBottom: 16, border: '1px solid #e2e8f0' }}>
                                <div style={{ width: 64, height: 64, borderRadius: '50%', overflow: 'hidden', background: 'linear-gradient(135deg, #2563eb, #1e40af)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                    {(profilePicPreview || profilePhotoPath) ? (
                                        <img
                                            src={profilePicPreview || buildUrl(profilePhotoPath)}
                                            alt="Profile"
                                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                        />
                                    ) : (
                                        <span style={{ color: '#fff', fontWeight: 900, fontSize: '1.4rem' }}>
                                            {user?.full_name ? user.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() : 'U'}
                                        </span>
                                    )}
                                </div>
                                <div style={{ flex: 1 }}>
                                    <div style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.9rem' }}>{user?.full_name || 'Receiver'}</div>
                                    <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 2 }}>{profilePhotoPath ? 'Profile photo uploaded' : 'No profile photo yet'}</div>
                                </div>
                                {profilePhotoPath && (
                                    <button onClick={() => setShowProfilePicModal(true)}
                                        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#eff6ff', color: '#2563eb', border: '1px solid #bfdbfe', borderRadius: 8, padding: '7px 14px', fontWeight: 600, fontSize: '0.8rem', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                                        <Eye size={14} /> View
                                    </button>
                                )}
                            </div>

                            {/* Change + Save row */}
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

                        {/* ── Verification ID ── */}
                        <div className="card shadow-sm p-6 border border-slate-100 mb-6">
                            <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: 4, color: '#1e293b', display: 'flex', alignItems: 'center', gap: 8 }}>
                                <ShieldCheck size={18} color="#7c3aed" /> Verification ID
                            </h3>
                            <p className="text-gray-500 text-sm mb-5">View your current verification document or upload a new one.</p>

                            {/* Current preview */}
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

                            {/* Change + Save row */}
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

                        {/* ── Personal Information ── */}
                        <div className="card shadow-sm p-6 border border-slate-100 mb-6">
                            <div className="border-b border-slate-100 pb-4 mb-6">
                                <h2 className="text-xl font-bold text-slate-800">Personal Information</h2>
                                <p className="text-sm text-slate-500">Update your details and public profile presence.</p>
                            </div>
                            <div className="space-y-6">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="form-group">
                                        <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Full Name</label>
                                        <input type="text" className="form-control" style={{ background: '#f8fafc' }} value={profileForm.fullName} onChange={e => setProfileForm({ ...profileForm, fullName: sanitizeName(e.target.value) })} placeholder="Your full name" />
                                    </div>
                                    <div className="form-group">
                                        <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Phone Number</label>
                                        <input type="tel" className="form-control" style={{ background: '#f8fafc' }} value={profileForm.phone} onChange={e => setProfileForm({ ...profileForm, phone: sanitizePhone(e.target.value) })} placeholder="Your contact number" />
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="form-group">
                                        <label className="block text-xs font-bold text-slate-500 uppercase mb-2">District</label>
                                        <select className="form-control" style={{ background: '#f8fafc' }} value={profileForm.district} onChange={e => setProfileForm({ ...profileForm, district: e.target.value })}>
                                            <option value="">Select District</option>
                                            {KERALA_DISTRICTS_LIST.map(d => <option key={d} value={d}>{d}</option>)}
                                        </select>
                                    </div>
                                    <div className="form-group">
                                        <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Place / City</label>
                                        <input type="text" className="form-control" style={{ background: '#f8fafc' }} value={profileForm.place} onChange={e => setProfileForm({ ...profileForm, place: e.target.value })} placeholder="City/Town" />
                                    </div>
                                </div>
                                <div className="form-group">
                                    <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Permanent Address</label>
                                    <textarea className="form-control" rows="3" style={{ background: '#f8fafc' }} value={profileForm.address} onChange={e => setProfileForm({ ...profileForm, address: e.target.value })} placeholder="Your detailed address"></textarea>
                                </div>
                                <div className="pt-4 flex justify-end border-t border-slate-100">
                                    <button
                                        className="primary-btn shadow-md"
                                        style={{ padding: '12px 30px', background: 'linear-gradient(135deg, #2563eb, #1e40af)', display: 'inline-flex', alignItems: 'center', gap: 8 }}
                                        onClick={handleProfileUpdate}
                                    >
                                        <CheckCircle2 size={16} /> Save Details
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* ── Password ── */}
                        <div className="card shadow-sm p-6 border border-slate-100">
                            <h3 className="border-b border-slate-100 pb-4 mb-6 text-xl font-bold text-slate-800">Security / Change Password</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="form-group">
                                    <label className="block text-xs font-bold text-slate-500 uppercase mb-2">New Password</label>
                                    <div className="relative">
                                        <input
                                            type={showNewPassword ? "text" : "password"}
                                            className="form-control"
                                            style={{ background: '#f8fafc' }}
                                            placeholder="Enter new password"
                                            value={passwordForm.newPassword}
                                            onChange={e => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                                        />
                                        <button
                                            className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
                                            onClick={() => setShowNewPassword(!showNewPassword)}
                                        >
                                            {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                        </button>
                                    </div>
                                </div>
                                <div className="form-group">
                                    <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Confirm New Password</label>
                                    <div className="relative">
                                        <input
                                            type={showConfirmPassword ? "text" : "password"}
                                            className="form-control"
                                            style={{ background: '#f8fafc' }}
                                            placeholder="Confirm new password"
                                            value={passwordForm.confirmPassword}
                                            onChange={e => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                                        />
                                        <button
                                            className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
                                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                        >
                                            {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                        </button>
                                    </div>
                                </div>
                            </div>
                            <div className="pt-4 flex justify-end border-t border-slate-100 mt-6">
                                <button className="primary-btn w-full md:w-auto" style={{ padding: '12px 30px', background: '#334155' }} onClick={handlePasswordUpdate}>Securely Update Password</button>
                            </div>
                        </div>
                    </div>
                </div>
            );
        default: return (
            <div className="text-center py-20">
                <h3 className="text-gray-400">Section not found</h3>
                <button className="primary-btn mt-4" onClick={() => setActiveTab('Overview')}>Go to Overview</button>
            </div>
        );
                }
            })()}
        </>
    );
};

const renderDashboard = () => (
    <div className="dashboard-container-with-sidebar" id="dashboard">
        {renderSidebar()}
        <main className="dashboard-main-content-area">
            <div className="dashboard-content-wrapper">
                <div className="dashboard-content-area">
                    {loading ? (
                        <div className="flex-center h-96 flex-col gap-4">
                            <div className="loader"></div>
                            <p className="text-gray-400 animate-pulse">Syncing dashboard data...</p>
                        </div>
                    ) : (
                        <ErrorBoundary key={activeTab}>{renderSection()}</ErrorBoundary>
                    )}
                </div>
            </div>
        </main>
    </div>
);

const showDashboard = location.hash === '#dashboard';

return (
    <div className={`donor-dashboard-container ${showDashboard ? 'dashboard-mode' : 'landing-mode'}`}>
        <Header />
        {showDashboard ? (
            <>
                {renderDashboard()}

                {/* Profile Picture Viewer Modal */}
                {showProfilePicModal && (
                    <div
                        onClick={() => setShowProfilePicModal(false)}
                        style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.82)', zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
                    >
                        <div
                            onClick={e => e.stopPropagation()}
                            style={{ background: '#1e293b', borderRadius: 18, overflow: 'hidden', maxWidth: 520, width: '100%', boxShadow: '0 30px 80px rgba(0,0,0,0.6)' }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                                <span style={{ color: '#f1f5f9', fontWeight: 700, fontSize: '1rem' }}>Profile Photo</span>
                                <button onClick={() => setShowProfilePicModal(false)} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: '#fff', borderRadius: '50%', width: 32, height: 32, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <X size={18} />
                                </button>
                            </div>
                            <div style={{ padding: 24, display: 'flex', justifyContent: 'center', background: '#0f172a' }}>
                                <img
                                    src={buildUrl(profilePhotoPath)}
                                    alt="Profile"
                                    style={{ maxWidth: '100%', maxHeight: '70vh', objectFit: 'contain', borderRadius: 10 }}
                                />
                            </div>
                        </div>
                    </div>
                )}

                {/* ID Proof Viewer Modal */}
                {showIdProofModal && (
                    <div
                        onClick={() => setShowIdProofModal(false)}
                        style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.82)', zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
                    >
                        <div
                            onClick={e => e.stopPropagation()}
                            style={{ background: '#1e293b', borderRadius: 18, overflow: 'hidden', maxWidth: 680, width: '100%', boxShadow: '0 30px 80px rgba(0,0,0,0.6)' }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                                <span style={{ color: '#f1f5f9', fontWeight: 700, fontSize: '1rem' }}>Verification ID Document</span>
                                <button onClick={() => setShowIdProofModal(false)} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: '#fff', borderRadius: '50%', width: 32, height: 32, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <X size={18} />
                                </button>
                            </div>
                            <div style={{ padding: 24, display: 'flex', justifyContent: 'center', background: '#0f172a' }}>
                                <img
                                    src={buildUrl(idProofPath)}
                                    alt="ID Document"
                                    style={{ maxWidth: '100%', maxHeight: '70vh', objectFit: 'contain', borderRadius: 10 }}
                                />
                            </div>
                        </div>
                    </div>
                )}
            </>
        ) : (
            <>
                <HeroSlider />
                <AboutSection />
                <ReceiverServicesSection />
                <ContentSection />
                <ContactSection />
                <Footer />
            </>
        )}
    </div>
);
};

export default ReceiverDashboard;