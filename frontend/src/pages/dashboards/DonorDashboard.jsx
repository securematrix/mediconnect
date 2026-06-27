import React, { useState, useEffect, useRef } from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { io } from 'socket.io-client';
import API_BASE_URL from '../../config/api';
import {
    LayoutDashboard,
    Droplet,
    AlertCircle,
    MapPin,
    Users,
    PlusCircle,
    History,
    Settings,
    LogOut,
    ChevronRight,
    CheckCircle2,
    Info,
    Calendar,
    User,
    Phone,
    Weight,
    FileText,
    Activity,
    Heart,
    X,
    Eye,
    EyeOff,
    Maximize2,
    Download,
    Camera,
    ShieldCheck,
    MessageCircle,
    Send,
    Building2,
    Filter,
    Trash2,
    Search,
    Bookmark,
    Ambulance,
    CalendarClock,
    Siren,
    BookMarked,
    Plus,
    Link2,
    Link2Off,
    TrendingUp,
    Star,
    Award,
    Clock,
    Bell,
    MoreVertical,
    Edit2
} from 'lucide-react';
import { validatePhone, validateName, sanitizePhone, sanitizeName, PHONE_ERROR_MESSAGE, NAME_ERROR_MESSAGE } from '../../utils/validation';
import { useLocation, useNavigate } from 'react-router-dom';
import Header from '../../components/landing/Header';
import HeroSlider from '../../components/landing/HeroSlider';
import AboutSection from '../../components/landing/AboutSection';
import DonorServicesSection from '../../components/landing/DonorServicesSection';
import ContentSection from '../../components/landing/ContentSection';
import ContactSection from '../../components/landing/ContactSection';
import Footer from '../../components/landing/Footer';
import KERALA_DISTRICTS from '../../config/districts';
import '../../styles/DonorDashboard.css';
import '../../styles/ImageManagement.css';
import '../../styles/VolunteerDashboard.css';
import BloodRequestChatPanel from '../../components/BloodRequestChatPanel';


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

    static getDerivedStateFromError(error) {
        return { hasError: true };
    }

    componentDidCatch(error, errorInfo) {
        console.error("Dashboard Section Error:", error, errorInfo);
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="card text-center p-8 bg-red-50 text-red-600 border border-red-200 m-4">
                    <AlertCircle size={48} className="mx-auto mb-4" />
                    <h3 className="text-lg font-bold">Something went wrong.</h3>
                    <p className="mb-4">We couldn't load this section. Please try refreshing or contact support.</p>
                    <button className="secondary-btn mx-auto" onClick={() => this.setState({ hasError: false })}>Try Again</button>
                </div>
            );
        }
        return this.props.children;
    }
}

const DonorDashboard = () => {
    const { user, logout, updateUser } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate('/');
    };

    const [activeTab, setActiveTab] = useState('Overview');
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState({ total_donations: 0, rewards: 0, level: 'Bronze', blood_group: 'O+', is_available: true });
    const [nearbyRequests, setNearbyRequests] = useState([]);
    const [history, setHistory] = useState([]);
    const [camps, setCamps] = useState([]);
    const [savedCamps, setSavedCamps] = useState([]);
    const [campDistrictFilter, setCampDistrictFilter] = useState('');
    const [donors, setDonors] = useState([]);
    const [donorSearch, setDonorSearch] = useState('');
    const [bloodGroupFilter, setBloodGroupFilter] = useState('');
    const [isDashboardVisible, setIsDashboardVisible] = useState(false);
    const [selectedItemDetails, setSelectedItemDetails] = useState(null);
    const [showEligibilityInfo, setShowEligibilityInfo] = useState(false);

    // Emergency Request Workflow State
    const [emergencyRequests, setEmergencyRequests] = useState([]);
    const [donorProfiles, setDonorProfiles] = useState([]);
    const [selectedDonorProfile, setSelectedDonorProfile] = useState({});
    const [realTimeErrors, setRealTimeErrors] = useState({});

    // ===== NEW: Blood Groups & Incoming Requests State =====
    const [bloodGroups, setBloodGroups] = useState([]);
    const [additionalMembers, setAdditionalMembers] = useState([]);
    const [incomingRequests, setIncomingRequests] = useState([]);
    const [bloodHistory, setBloodHistory] = useState([]);
    const [newMemberForm, setNewMemberForm] = useState({ name: '', age: '', blood_group: '', health_notes: '' });
    const [showAddMember, setShowAddMember] = useState(false);
    const [bgSaving, setBgSaving] = useState(false);
    const [incomingLoading, setIncomingLoading] = useState(false);

    // ===== ENHANCED NEARBY DONORS STATE =====
    const [enhancedDonors, setEnhancedDonors] = useState([]);
    const [donorDistrictFilter, setDonorDistrictFilter] = useState('');
    const [donorBloodGroupFilter, setDonorBloodGroupFilter] = useState('');
    const [enhancedDonorsLoading, setEnhancedDonorsLoading] = useState(false);
    const KERALA_DISTRICTS = [
        'Alappuzha', 'Ernakulam', 'Idukki', 'Kannur', 'Kasaragod', 'Kollam',
        'Kottayam', 'Kozhikode', 'Malappuram', 'Palakkad', 'Pathanamthitta',
        'Thiruvananthapuram', 'Thrissur', 'Wayanad'
    ];

    // ===== ORGAN SEARCH STATE =====
    const [organSearchBloodGroup, setOrganSearchBloodGroup] = useState('');
    const [organSearchOrganType, setOrganSearchOrganType] = useState('');
    const [organSearchDistrict, setOrganSearchDistrict] = useState('');
    const [organSearchResults, setOrganSearchResults] = useState([]);
    const [organSearchLoading, setOrganSearchLoading] = useState(false);
    const [organSearchDone, setOrganSearchDone] = useState(false);
    const [organRequestingId, setOrganRequestingId] = useState(null);
    const [myOrganRequests, setMyOrganRequests] = useState([]);
    const [myBloodRequests, setMyBloodRequests] = useState([]);
    const [chatRequestId, setChatRequestId] = useState(null); // blood request _id whose chat is open


    // ===== AMBULANCE PRE-BOOKING STATE =====
    const [myAmbulance, setMyAmbulance] = useState(null);
    const [ambuSearchDistrict, setAmbuSearchDistrict] = useState('');
    const [ambuSearchPlace, setAmbuSearchPlace] = useState('');
    const [ambuSearchResults, setAmbuSearchResults] = useState([]);
    const [ambuSearchLoading, setAmbuSearchLoading] = useState(false);
    const [prebookForm, setPrebookForm] = useState({
        name: '', contact_number: '', pickup_date: '', pickup_time: '',
        pickup_place: '', pickup_lat: null, pickup_lng: null,
        drop_place: '', drop_address: '', drop_lat: null, drop_lng: null, need: ''
    });
    const [myPrebookings, setMyPrebookings] = useState([]);
    const [prebookSubmitting, setPrebookSubmitting] = useState(false);
    const [showPrebookForm, setShowPrebookForm] = useState(false);
    const [pickingMap, setPickingMap] = useState(null);
    const mapRef = useRef(null);
    const leafletMap = useRef(null);
    const leafletMarker = useRef(null);

    // ===== CHAT STATE (WebSocket) =====
    const [activeChatDonor, setActiveChatDonor] = useState(null);
    const [chatMessages, setChatMessages] = useState([]);
    const [chatInput, setChatInput] = useState('');
    const socketRef = useRef(null);
    const chatEndRef = useRef(null);


    const ALL_BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

    const backendUrl = API_BASE_URL.replace('/api', '');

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
    // DB-stored paths (from donor profile API, not auth context)
    const [profilePhotoPath, setProfilePhotoPath] = useState(user?.profile_photo || null);
    const [idProofPath, setIdProofPath] = useState(null);

    // Helper: build full URL from a relative path
    const buildUrl = (path) => {
        if (!path) return null;
        if (path.startsWith('http')) return path;
        return `http://localhost:5000/${path}`;
    };


    useEffect(() => {
        setIsDashboardVisible(location.hash === '#dashboard');
        if (location.hash === '#dashboard') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
            if (location.state?.activeTab) {
                setActiveTab(location.state.activeTab);
            }
        }
    }, [location.hash, location.state]);

    // Form State
    const [wizardStep, setWizardStep] = useState(1);
    const [formData, setFormData] = useState({
        donationType: 'Organ',
        fullName: '',
        phone: '',
        address: '',
        district: '',
        place: '',
        bloodGroup: '',
        age: '',
        weight: '',
        idProof: null,
        organs: [],
        emergencyContactName: '',
        emergencyContactPhone: '',
        emergencyContactRelation: '',
        hasHealthIssues: false,
        healthIssueDetails: '',
        vitalsConfirmed: false,
        consent: false,
        lat: '',
        lng: '',
        donor_type: 'self'
    });

    const [requestForm, setRequestForm] = useState({
        name: '',
        phone: '',
        address: '',
        place: '',
        district: '',
        bloodGroup: '',
        units: '',
        urgency: 'Normal'
    });

    useEffect(() => {
        fetchDashboardData();
    }, []);

    useEffect(() => {
        if (user) {
            setProfileForm({
                fullName: user.full_name || '',
                phone: user.phone || '',
                district: user.district || '',
                place: user.place || '',
                address: user.address || ''
            });
            setPasswordForm({ newPassword: '', confirmPassword: '' });
        }
    }, [user, backendUrl]);

    // Auto-fill donation form when user opens wizard
    useEffect(() => {
        if (activeTab === 'Donate Organ' && user) {
            setFormData(prev => ({
                ...prev,
                fullName: user.full_name || '',
                phone: user.phone || '',
                address: user.address || '',
                district: user.district || '',
                place: user.place || ''
            }));
        }
    }, [activeTab, user]);

    // Map Initialization for Donation Wizard with District Auto-Focus
    useEffect(() => {
        if (activeTab === 'Donate Organ' && wizardStep === 1) {
            const initMap = () => {
                if (!window.L) return;
                const mapContainer = document.getElementById('map-selector');
                if (!mapContainer) return;

                // Cleanup previous instance if any
                if (mapContainer._leaflet_id) return;

                // Set initial view based on selected district or default to India
                let initialView = [20.5937, 78.9629];
                let initialZoom = 5;

                if (formData.district && DISTRICT_COORDS[formData.district]) {
                    initialView = DISTRICT_COORDS[formData.district];
                    initialZoom = 10;
                }

                const map = window.L.map('map-selector').setView(initialView, initialZoom);
                window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);

                let marker;
                map.on('click', (e) => {
                    if (marker) map.removeLayer(marker);
                    marker = window.L.marker(e.latlng).addTo(map);
                    setFormData(prev => ({ ...prev, lat: e.latlng.lat, lng: e.latlng.lng }));
                });
            };

            setTimeout(initMap, 500);
        }
    }, [activeTab, wizardStep, formData.district]);

    // Fetch enhanced nearby donors when tab or district filter changes
    useEffect(() => {
        if (activeTab === 'Nearby Donors' && isDashboardVisible) {
            fetchEnhancedDonors(donorDistrictFilter);
        }
    }, [activeTab, isDashboardVisible, donorDistrictFilter]);

    useEffect(() => {
        if ((activeTab === 'Nearby Camps' || activeTab === 'Saved Camps') && isDashboardVisible) {
            fetchCamps(campDistrictFilter);
        }
    }, [activeTab, isDashboardVisible, campDistrictFilter]);

    const fetchCamps = async (district = '') => {
        try {
            const [nearbyCampsRes, savedCampsRes] = await Promise.all([
                api.get(`/hospital/camps/nearby?district=${district}`),
                api.get('/hospital/camps/saved')
            ]);
            if (nearbyCampsRes.success) setCamps(nearbyCampsRes.data);
            if (savedCampsRes.success) setSavedCamps(savedCampsRes.data);
        } catch (err) {
            console.error('Error fetching camps:', err);
        }
    };

    const handleSaveCamp = async (campId) => {
        try {
            const res = await api.post(`/hospital/camps/${campId}/save`);
            if (res.success) {
                fetchCamps(campDistrictFilter);
            }
        } catch (err) {
            console.error('Error saving camp:', err);
        }
    };

    const handleUnsaveCamp = async (campId) => {
        if (!window.confirm('Are you sure you want to unsave this camp?')) return;
        try {
            const res = await api.delete(`/hospital/camps/${campId}/unsave`);
            if (res.success) {
                alert('Camp removed from saved list.');
                fetchCamps(campDistrictFilter); // fetchCamps handles both nearby and saved
            }
        } catch (err) {
            console.error('Error unsaving camp:', err);
            alert(err?.response?.data?.message || 'Failed to unsave camp.');
        }
    };




    const fetchDashboardData = async () => {
        setLoading(true);
        try {
            const [profileRes, nearRes, histRes, donorRes, myOrganReqRes, myBloodReqRes] = await Promise.all([
                api.get('/donor/profile'),
                api.get('/donor/requests/nearby'),
                api.get('/donor/history'),
                api.get('/donor/nearby-donors'),
                api.get('/hospital/my-organ-requests'),
                api.get('/auth/my-blood-requests')
            ].map(p => p.catch(e => ({ data: null, success: false }))));
            
            await fetchCamps(campDistrictFilter);


            if (profileRes.success && profileRes.data) {
                const p = profileRes.data;
                setStats(prev => ({
                    ...prev,
                    blood_group: p.blood_group || 'Not Set',
                    is_available: p.is_available ?? true
                }));
                setProfileForm({
                    fullName: p.name || user?.full_name || '',
                    phone: p.phone || '',
                    district: p.district || '',
                    place: p.place || '',
                    address: p.address || ''
                });
                // Store media paths from profile API
                if (p.profile_photo) setProfilePhotoPath(p.profile_photo);
                if (p.id_proof_path) setIdProofPath(p.id_proof_path);
            }
            if (nearRes.success) setNearbyRequests(nearRes.data);
            if (histRes.success) {
                setHistory(histRes.data);
                setStats(prev => ({
                    ...prev,
                    total_donations: histRes.data?.length || 0,
                    rewards: (histRes.data?.length || 0) * 100,
                    level: (histRes.data?.length || 0) > 5 ? 'Gold' : ((histRes.data?.length || 0) > 2 ? 'Silver' : 'Bronze')
                }));
            }
            if (donorRes.success) setDonors(donorRes.data);
            if (myOrganReqRes.success) setMyOrganRequests(myOrganReqRes.data);
            if (myBloodReqRes.success) setMyBloodRequests(myBloodReqRes.data);

        } catch (err) {
            console.error("Fetch failed", err);
        } finally {
            setLoading(false);
        }
    };

    const toggleAvailability = async () => {
        try {
            const newStatus = !stats.is_available;
            const res = await api.put('/donor/profile', { is_available: newStatus, blood_group: stats.blood_group });
            if (res.success) {
                setStats(prev => ({ ...prev, is_available: newStatus }));
            }
        } catch (err) {
            alert("Failed to update status");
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

    const handleProfileUpdate = async () => {
        if (!validateName(profileForm.fullName)) {
            alert(NAME_ERROR_MESSAGE); // Changed toast.error to alert for consistency with existing alerts
            return;
        }
        if (!validatePhone(profileForm.phone)) {
            alert(PHONE_ERROR_MESSAGE); // Changed toast.error to alert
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
            const res = await api.put('/donor/profile', payload);
            if (res.success) {
                alert("Profile updated successfully!");
                updateUser({
                    full_name: profileForm.fullName,
                    district: profileForm.district,
                    place: profileForm.place
                });
                fetchDashboardData();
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

        // Validate file type
        const validTypes = ['image/jpeg', 'image/jpg', 'image/png'];
        if (!validTypes.includes(file.type)) {
            alert('Please select a valid image file (JPG, JPEG, or PNG)');
            return;
        }

        // Validate file size (max 5MB)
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

        // Validate file type
        const validTypes = ['image/jpeg', 'image/jpg', 'image/png'];
        if (!validTypes.includes(file.type)) {
            alert('Please select a valid image file (JPG, JPEG, or PNG)');
            return;
        }

        // Validate file size (max 5MB)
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

            const res = await api.put('/donor/update-profile-picture', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            if (res.success) {
                alert('Profile picture updated successfully!');
                // Update user context and local path state
                updateUser({ profile_photo: res.data.profile_photo_path });
                setProfilePhotoPath(res.data.profile_photo_path);
                // Reset state
                setSelectedProfilePic(null);
                setProfilePicPreview(null);
                // Refresh data
                fetchDashboardData();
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

            const res = await api.put('/donor/update-id-proof', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            if (res.success) {
                alert('ID proof updated successfully!');
                // Update local path state immediately
                if (res.data?.id_proof_path) setIdProofPath(res.data.id_proof_path);
                // Reset state
                setSelectedIdProof(null);
                setIdProofPreview(null);
                // Refresh data
                fetchDashboardData();
            }
        } catch (e) {
            console.error(e);
            alert('Failed to update ID proof');
        }
    };

    // ========== EMERGENCY REQUEST WORKFLOW FUNCTIONS ==========

    const fetchEmergencyRequests = async () => {
        try {
            const res = await api.get('/donor/emergency-requests');
            if (res?.success) {
                setEmergencyRequests(res.data || []);
            }
        } catch (err) {
            console.error('Failed to fetch emergency requests:', err);
        }
    };

    const fetchDonorProfiles = async () => {
        try {
            const res = await api.get('/donor/sub-profiles');
            if (res?.success) {
                setDonorProfiles(res.data || []);
                // Set default selection to main profile for each request
                if (res.data.length > 0) {
                    const defaults = {};
                    res.data.forEach(profile => {
                        if (profile.type === 'main') {
                            defaults['default'] = profile.id;
                        }
                    });
                    setSelectedDonorProfile(defaults);
                }
            }
        } catch (err) {
            console.error('Failed to fetch donor profiles:', err);
        }
    };

    const handleAcceptRequest = async (requestId) => {
        // Multi-level fallback: Specific Selection -> Default Selection -> Main Profile Object -> "main" string
        const selectedProfile = 
            selectedDonorProfile[requestId] || 
            selectedDonorProfile['default'] || 
            donorProfiles.find(p => p.type === 'main')?.id || 
            "main";

        try {
            const res = await api.post('/donor/accept-request', {
                request_id: requestId,
                donor_profile_id: selectedProfile
            });

            if (res?.success) {
                alert('Request accepted successfully! The receiver can now see your details.');
                fetchEmergencyRequests();
                fetchIncomingRequests(); // Added to refresh the combined list
            }
        } catch (err) {
            alert('Failed to accept request: ' + (err.response?.data?.message || 'Unknown error'));
        }
    };

    // Fetch data when tab changes
    useEffect(() => {
        if (activeTab === 'Incoming Requests' && isDashboardVisible) {
            fetchIncomingRequests();
        }
        if (activeTab === 'Blood History' && isDashboardVisible) {
            fetchBloodHistory();
        }
        if (activeTab === 'Donation History' && isDashboardVisible) {
            // history already loaded in main fetch
        }
    }, [activeTab, isDashboardVisible]);

    // ===== NEW: Blood Groups Functions =====
    const fetchBloodGroups = async () => {
        try {
            const res = await api.get('/donor/blood-groups');
            if (res?.success) {
                setBloodGroups(res.data.blood_groups || []);
                setAdditionalMembers(res.data.additional_members || []);
                setStats(prev => ({ ...prev, is_available: res.data.is_available ?? true }));
            }
        } catch (err) {
            console.error('Failed to fetch blood groups:', err);
        }
    };

    const handleToggleBloodGroup = (bg) => {
        setBloodGroups(prev =>
            prev.includes(bg) ? prev.filter(g => g !== bg) : [...prev, bg]
        );
    };

    const handleSaveBloodGroups = async () => {
        setBgSaving(true);
        try {
            const res = await api.put('/donor/blood-groups', {
                blood_groups: bloodGroups,
                additional_members: additionalMembers,
                is_available: stats.is_available
            });
            if (res?.success) {
                alert('Blood groups saved successfully!');
            }
        } catch (err) {
            alert('Failed to save blood groups.');
        } finally {
            setBgSaving(false);
        }
    };

    const handleAddMember = () => {
        if (!newMemberForm.name || !newMemberForm.age || !newMemberForm.blood_group) {
            alert('Please fill Name, Age, and Blood Group for the member.');
            return;
        }
        if (!validateName(newMemberForm.name)) {
            alert(NAME_ERROR_MESSAGE);
            return;
        }
        setAdditionalMembers(prev => [...prev, { ...newMemberForm, name: sanitizeName(newMemberForm.name) }]);
        setNewMemberForm({ name: '', age: '', blood_group: '', health_notes: '' });
        setShowAddMember(false);
    };

    const handleRemoveMember = (index) => {
        setAdditionalMembers(prev => prev.filter((_, i) => i !== index));
    };

    const handleToggleAvailability = async (newVal) => {
        try {
            const res = await api.put('/donor/toggle-availability', { is_available: newVal });
            if (res?.success) {
                setStats(prev => ({ ...prev, is_available: newVal }));
            }
        } catch (err) {
            alert('Failed to update availability.');
        }
    };

    // ===== NEW: Incoming Requests Functions =====
    const fetchIncomingRequests = async () => {
        setIncomingLoading(true);
        try {
            const res = await api.get('/donor/incoming-requests');
            if (res?.success) {
                setIncomingRequests(res.data || []);
            }
        } catch (err) {
            console.error('Failed to fetch incoming requests:', err);
        } finally {
            setIncomingLoading(false);
        }
    };

    const handleUpdateIncomingStatus = async (logId, newStatus) => {
        try {
            const res = await api.put(`/donor/incoming-requests/${logId}/status`, { status: newStatus });
            if (res?.success) {
                alert(`Request ${newStatus === 'accepted' ? 'Accepted' : 'Marked as Completed'}!`);
                fetchIncomingRequests();
            }
        } catch (err) {
            alert('Failed to update status: ' + (err?.message || 'Unknown error'));
        }
    };

    const handleCompleteBloodRequest = async (requestId) => {
        if (!window.confirm("Mark this donation as completed?")) return;
        try {
            const res = await api.put(`/donor/blood-requests/${requestId}/complete`);
            if (res?.success) {
                alert("Donation marked as completed! Points awarded.");
                fetchIncomingRequests();
                fetchDashboardData();
            }
        } catch (err) {
            alert("Failed to complete request: " + (err.response?.data?.message || "Unknown error"));
        }
    };

    const handleDeleteIncomingRequest = async (logId) => {
        if (!window.confirm("Are you sure you want to delete this request from your dashboard?")) return;
        try {
            const res = await api.delete(`/donor/incoming-requests/${logId}`);
            if (res?.success) {
                alert('Request deleted!');
                fetchIncomingRequests();
            }
        } catch (err) {
            alert('Failed to delete request: ' + (err?.message || 'Unknown error'));
        }
    };

    // ===== NEW: Blood History =====
    const fetchBloodHistory = async () => {
        try {
            const res = await api.get('/donor/blood-history');
            if (res?.success) {
                setBloodHistory(res.data || []);
            }
        } catch (err) {
            console.error('Failed to fetch blood history:', err);
        }
    };


    // ===== ENHANCED NEARBY DONORS FUNCTIONS =====
    const fetchEnhancedDonors = async (district = '') => {
        setEnhancedDonorsLoading(true);
        try {
            const url = district
                ? `/donor/nearby-donors-enhanced?district=${encodeURIComponent(district)}`
                : '/donor/nearby-donors-enhanced';
            const res = await api.get(url);
            if (res?.success) {
                setEnhancedDonors(res.data || []);
            }
        } catch (err) {
            console.error('Failed to fetch enhanced donors:', err);
        } finally {
            setEnhancedDonorsLoading(false);
        }
    };

    // ===== CHAT FUNCTIONS (Real-time WebSocket) =====
    const openChat = (donor) => {
        setActiveChatDonor(donor);
        setChatMessages([]);
        setChatInput('');

        const backendBase = API_BASE_URL.replace('/api', '');
        const socket = io(backendBase, { transports: ['websocket', 'polling'] });
        socketRef.current = socket;

        socket.on('connect', () => {
            socket.emit('join_chat', {
                my_user_id: user?._id || user?.id,
                other_user_id: donor.donor_id
            });
        });

        socket.on('chat_history', (data) => {
            setChatMessages(data.messages || []);
        });

        socket.on('new_message', (msg) => {
            setChatMessages(prev => {
                // Avoid duplicates
                if (prev.some(m => m._id === msg._id)) return prev;
                return [...prev, msg];
            });
        });

        socket.on('disconnect', () => { });
    };

    const closeChat = () => {
        if (socketRef.current) {
            if (activeChatDonor) {
                socketRef.current.emit('leave_chat', {
                    my_user_id: user?._id || user?.id,
                    other_user_id: activeChatDonor.donor_id
                });
            }
            socketRef.current.disconnect();
            socketRef.current = null;
        }
        setActiveChatDonor(null);
        setChatMessages([]);
        setChatInput('');
    };

    const sendChatMessage = () => {
        if (!chatInput.trim() || !activeChatDonor || !socketRef.current) return;
        const msgText = chatInput.trim();
        setChatInput('');
        socketRef.current.emit('send_message', {
            from_user_id: user?._id || user?.id,
            to_user_id: activeChatDonor.donor_id,
            message: msgText
        });
    };

    // Cleanup socket on unmount
    useEffect(() => {
        return () => {
            if (socketRef.current) { socketRef.current.disconnect(); }
        };
    }, []);

    // Auto-scroll chat to bottom
    useEffect(() => {
        if (chatEndRef.current) {
            chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [chatMessages]);

    // ===== AMBULANCE PRE-BOOKING FUNCTIONS =====
    const fetchMyAmbulance = async () => {
        try {
            const res = await api.get('/ambulance/connection/my-ambulance');
            if (res.success) setMyAmbulance(res.data);
        } catch (e) { console.error(e); }
    };

    const fetchMyPrebookings = async () => {
        try {
            const res = await api.get('/ambulance/my-prebookings');
            if (res.success) setMyPrebookings(res.data);
        } catch (e) { console.error(e); }
    };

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
            if (res.success) { alert(res.message); fetchMyAmbulance(); searchAmbulanceUsers(); }
        } catch (e) { alert(e?.response?.data?.message || 'Request failed.'); }
    };

    const unassignAmbulance = async () => {
        if (!window.confirm('Remove ambulance connection?')) return;
        try {
            const res = await api.delete('/ambulance/connection/unassign');
            if (res.success) { setMyAmbulance(null); alert(res.message); }
        } catch (e) { alert('Unassign failed.'); }
    };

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

    const submitPrebookForm = async () => {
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
            const payload = {
                ...prebookForm,
                name: sanitizeName(prebookForm.name),
                contact_number: sanitizePhone(prebookForm.contact_number),
                district: user?.district || ''
            };
            const res = await api.post('/ambulance/prebook', payload);
            if (res.success) {
                alert(res.message);
                setPrebookForm({ name: '', contact_number: '', pickup_date: '', pickup_time: '', pickup_place: '', pickup_lat: null, pickup_lng: null, drop_place: '', drop_address: '', drop_lat: null, drop_lng: null, need: '' });
                setShowPrebookForm(false);
                fetchMyPrebookings();
            }
        } catch (e) { alert(e?.response?.data?.message || 'Pre-booking failed.'); }
        finally { setPrebookSubmitting(false); }
    };

    const handleCancelPrebook = async (pbId) => {
        if (!window.confirm('Cancel this pre-booking?')) return;
        try {
            const res = await api.delete(`/ambulance/prebook/${pbId}/cancel`);
            if (res.success) { alert(res.message); fetchMyPrebookings(); }
        } catch (e) { alert(e?.response?.data?.message || 'Cancel failed.'); }
    };

    const openMapPicker = (type) => {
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

    // Fetch ambulance data when tab changes
    useEffect(() => {
        if (activeTab === 'Ambulance' || activeTab === 'Pre-book Ambulance') {
            fetchMyAmbulance();
            fetchMyPrebookings();
        }
    }, [activeTab]);

    const handleRequestSubmit = async () => {
        if (!validateName(requestForm.name)) {
            alert(NAME_ERROR_MESSAGE); // Changed toast.error to alert
            return;
        }
        if (!validatePhone(requestForm.phone)) {
            alert(PHONE_ERROR_MESSAGE); // Changed toast.error to alert
            return;
        }
        
        if (!requestForm.name || !requestForm.phone || !requestForm.bloodGroup || !requestForm.address || !requestForm.place || !requestForm.district) {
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
                alert("Request submitted successfully!");
                setRequestForm({
                    name: '', phone: '', address: '', place: '', district: '', bloodGroup: '', units: '', urgency: 'Normal'
                });
                setActiveTab('My Blood Requests');
                fetchDashboardData();
            }
        } catch (e) {
            console.error(e);
            alert("Failed to submit request.");
        }
    };

    const handleInputChange = (e) => {
        const { name, value, type, checked, files } = e.target;
        
        let processedValue = value;
        const newErrors = { ...realTimeErrors };
        
        if (name === 'fullName' || name === 'emergencyContactName') {
            processedValue = sanitizeName(value);
            if (processedValue.length > 0 && !validateName(processedValue)) newErrors[name] = NAME_ERROR_MESSAGE;
            else delete newErrors[name];
        } else if (name === 'phone' || name === 'emergencyContactPhone') {
            processedValue = sanitizePhone(value);
            if (processedValue.length > 0 && processedValue.length !== 10) newErrors[name] = "Phone number must be exactly 10 digits";
            else delete newErrors[name];
        }
        
        setRealTimeErrors(newErrors);
        setFormData(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : (type === 'file' ? files[0] : processedValue)
        }));
    };

    const handleBloodRequestInputChange = (e) => {
        const { name, value } = e.target;
        let processedValue = value;
        const newErrors = { ...realTimeErrors };
        
        if (name === 'name') {
            processedValue = sanitizeName(value);
            if (processedValue.length > 0 && !validateName(processedValue)) newErrors.requestName = NAME_ERROR_MESSAGE;
            else delete newErrors.requestName;
        } else if (name === 'phone') {
            processedValue = sanitizePhone(value);
            if (processedValue.length > 0 && processedValue.length !== 10) newErrors.requestPhone = "Phone number must be exactly 10 digits";
            else delete newErrors.requestPhone;
        }
        
        setRealTimeErrors(newErrors);
        setRequestForm(prev => ({ ...prev, [name]: processedValue }));
    };

    // Handle organ multi-select toggle
    const handleOrganToggle = (organ) => {
        setFormData(prev => ({
            ...prev,
            organs: prev.organs.includes(organ)
                ? prev.organs.filter(o => o !== organ)
                : [...prev.organs, organ]
        }));
    };

    const validateStep1 = () => {
        if (!formData.fullName || !formData.phone || !formData.bloodGroup || !formData.age || !formData.weight || !formData.idProof || !formData.district || !formData.place) {
            alert("Please fill all mandatory fields including District and Place, and upload ID proof.");
            return false;
        }
        if (!validateName(formData.fullName)) {
            alert(NAME_ERROR_MESSAGE);
            return false;
        }
        if (!validatePhone(formData.phone)) {
            alert(PHONE_ERROR_MESSAGE);
            return false;
        }
        if (formData.organs.length === 0) {
            alert("Please select at least one organ you wish to donate.");
            return false;
        }
        if (!formData.emergencyContactName || !formData.emergencyContactPhone) {
            alert("Please provide your emergency contact name and phone number.");
            return false;
        }
        if (!validateName(formData.emergencyContactName)) {
            alert("Emergency contact " + NAME_ERROR_MESSAGE.toLowerCase());
            return false;
        }
        if (!validatePhone(formData.emergencyContactPhone)) {
            alert("Emergency contact " + PHONE_ERROR_MESSAGE.toLowerCase());
            return false;
        }
        if (parseInt(formData.age) < 18 || parseInt(formData.age) > 65) {
            alert("Age must be between 18 and 65.");
            return false;
        }
        if (parseInt(formData.weight) < 45) {
            alert("Weight must be at least 45kg.");
            return false;
        }
        if (!formData.lat || !formData.lng) {
            alert("Please pin your location on the map.");
            return false;
        }
        return true;
    };

    const handleWizardNext = () => {
        if (wizardStep === 1 && !validateStep1()) return;
        if (wizardStep === 2) {
            if (formData.hasHealthIssues && !formData.healthIssueDetails) {
                alert("Please provide details about your health issue.");
                return;
            }
            if (!formData.vitalsConfirmed) {
                alert("Please confirm your vitals are within range.");
                return;
            }
        }
        setWizardStep(prev => prev + 1);
    };

    const handleWizardSubmit = async () => {
        if (!formData.consent) {
            alert("Consent is required to submit.");
            return;
        }

        const payload = new FormData();
        Object.keys(formData).forEach(key => {
            if (formData[key] !== null) {
                if (key === 'organs') {
                    payload.append(key, JSON.stringify(formData[key]));
                } else {
                    payload.append(key, formData[key]);
                }
            }
        });
        payload.append('is_sub_profile', 'false');

        try {
            const res = await api.post('/donor/donate', payload, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            if (res.success) {
                alert("Organ donation pledge saved successfully! Awaiting review.");
                setWizardStep(1);
                setActiveTab('Overview');
                setFormData({
                    donationType: 'Organ',
                    fullName: '', phone: '', address: '', district: '', place: '', bloodGroup: '',
                    age: '', weight: '', idProof: null,
                    organs: [],
                    emergencyContactName: '', emergencyContactPhone: '', emergencyContactRelation: '',
                    hasHealthIssues: false, healthIssueDetails: '',
                    vitalsConfirmed: false, consent: false, lat: '', lng: '', donor_type: 'self'
                });
                fetchDashboardData();
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        } catch (err) {
            alert(err.response?.data?.message || "Submission failed. Please check your inputs.");
        }
    };

    const renderSidebar = () => (
        <aside className="donor-sidebar">
            <div className="sidebar-header">
                <h2 className="sidebar-title">Donor Portal</h2>
            </div>
            <nav className="sidebar-nav">
                {[
                    { name: 'Profile', icon: User },
                    { name: 'Overview', icon: LayoutDashboard },
                    { name: 'Incoming Requests', icon: AlertCircle, badge: incomingRequests.filter(r => r.status === 'pending').length },
                    { name: 'Blood History', icon: History },
                    { name: 'Nearby Camps', icon: Building2 },
                    { name: 'Saved Camps', icon: Bookmark },
                    { name: 'Request Blood', icon: PlusCircle },
                    { name: 'Organ Search', icon: Search },
                    { name: 'Accepted Organ Donation', icon: Heart, badge: myOrganRequests.filter(r => r.status === 'Accepted').length },
                    { name: 'My Blood Requests', icon: Droplet, badge: myBloodRequests.filter(r => r.status === 'Accepted').length },
                    { name: 'Pre-book Ambulance', icon: CalendarClock },
                    { name: 'Settings', icon: Settings },
                ].map(item => (
                    <button
                        key={item.name}
                        className={`sidebar-nav-item ${activeTab === item.name ? 'active' : ''}`}
                        onClick={() => setActiveTab(item.name)}
                    >
                        <item.icon size={20} className="sidebar-icon" />
                        <span className="sidebar-label">{item.name}</span>
                        {item.badge > 0 && (
                            <span style={{
                                background: '#dc2626', color: '#fff',
                                borderRadius: '50%', fontSize: '10px', fontWeight: 'bold',
                                width: '18px', height: '18px', display: 'flex',
                                alignItems: 'center', justifyContent: 'center', flexShrink: 0
                            }}>{item.badge}</span>
                        )}
                    </button>
                ))}
            </nav>
            <div className="sidebar-footer">
                <button className="sidebar-logout-btn" onClick={handleLogout}>
                    <LogOut size={18} />
                    <span>Logout</span>
                </button>
            </div>
        </aside>
    );

    // ... (logic)

    const renderSection = () => {

        // ── ORGAN SEARCH HELPERS ────────────────────────────────────────────────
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

        const ORGAN_TYPES = ['Heart', 'Kidney', 'Liver', 'Lungs', 'Pancreas', 'Cornea', 'Bone Marrow', 'Small Intestine', 'Skin Tissue'];

        switch (activeTab) {
            case 'Organ Search':
                return (
                    <div className="section-content animate-fade-in">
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
                                    {KERALA_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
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
                );


            case 'Overview':
                return (
                    <div className="section-content animate-fade-in">
                        {/* Welcome Banner */}
                        <div style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e3a5f 60%, #1e4976 100%)', borderRadius: 18, padding: '28px 32px', marginBottom: 28, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
                            <div>
                                <h1 style={{ margin: 0, fontSize: '1.7rem', fontWeight: 900, color: '#fff' }}>Welcome back, {user?.full_name?.split(' ')[0] || 'Donor'}! 👋</h1>
                                <p style={{ margin: '6px 0 0', color: 'rgba(255,255,255,0.75)', fontSize: '0.9rem' }}>Your generosity saves lives. Here's your donation summary.</p>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(255,255,255,0.12)', borderRadius: 50, padding: '8px 20px' }}>
                                <div style={{ width: 10, height: 10, borderRadius: '50%', background: stats.is_available ? '#4ade80' : '#fbbf24' }} />
                                <span style={{ fontWeight: 700, fontSize: '0.85rem' }}>{stats.is_available ? 'Available for Donation' : 'Currently Unavailable'}</span>
                            </div>
                        </div>

                        {/* Stats Cards */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16, marginBottom: 28 }}>
                            <div style={{ background: 'linear-gradient(135deg, #fef2f2, #fee2e2)', border: '1.5px solid #fca5a5', borderRadius: 14, padding: '20px 22px', display: 'flex', alignItems: 'center', gap: 14 }}>
                                <div style={{ width: 48, height: 48, borderRadius: '50%', background: '#dc2626', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                    <Droplet size={22} color="#fff" />
                                </div>
                                <div>
                                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '.05em' }}>Total Donations</div>
                                    <div style={{ fontSize: '1.8rem', fontWeight: 900, color: '#dc2626', lineHeight: 1.1 }}>{stats.total_donations}</div>
                                </div>
                            </div>
                            <div style={{ background: 'linear-gradient(135deg, #f0fdf4, #dcfce7)', border: '1.5px solid #86efac', borderRadius: 14, padding: '20px 22px', display: 'flex', alignItems: 'center', gap: 14 }}>
                                <div style={{ width: 48, height: 48, borderRadius: '50%', background: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                    <Award size={22} color="#fff" />
                                </div>
                                <div>
                                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '.05em' }}>Reward Points</div>
                                    <div style={{ fontSize: '1.8rem', fontWeight: 900, color: '#16a34a', lineHeight: 1.1 }}>{stats.rewards}</div>
                                </div>
                            </div>
                            <div style={{ background: 'linear-gradient(135deg, #eff6ff, #dbeafe)', border: '1.5px solid #93c5fd', borderRadius: 14, padding: '20px 22px', display: 'flex', alignItems: 'center', gap: 14 }}>
                                <div style={{ width: 48, height: 48, borderRadius: '50%', background: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                    <TrendingUp size={22} color="#fff" />
                                </div>
                                <div>
                                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '.05em' }}>Donor Level</div>
                                    <div style={{ fontSize: '1.8rem', fontWeight: 900, color: '#2563eb', lineHeight: 1.1 }}>{stats.level}</div>
                                </div>
                            </div>
                            <div style={{ background: 'linear-gradient(135deg, #fdf4ff, #f3e8ff)', border: '1.5px solid #c4b5fd', borderRadius: 14, padding: '20px 22px', display: 'flex', alignItems: 'center', gap: 14 }}>
                                <div style={{ width: 48, height: 48, borderRadius: '50%', background: '#7c3aed', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                    <Droplet size={22} color="#fff" />
                                </div>
                                <div>
                                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '.05em' }}>Blood Group</div>
                                    <div style={{ fontSize: '1.8rem', fontWeight: 900, color: '#7c3aed', lineHeight: 1.1 }}>{stats.blood_group}</div>
                                </div>
                            </div>
                        </div>

                        {/* Quick Actions + Info Grid */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
                            {/* Quick Actions */}
                            <div className="card" style={{ background: '#fff' }}>
                                <h3 style={{ margin: '0 0 16px', fontSize: '1rem', fontWeight: 700, color: '#1e293b', display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <Activity size={18} color="#dc2626" /> Quick Actions
                                </h3>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                                    {[
                                        { label: 'Request Blood', icon: PlusCircle, color: '#dc2626', bg: '#fef2f2', tab: 'Request Blood' },
                                        { label: 'Find Nearby Donors', icon: Users, color: '#2563eb', bg: '#eff6ff', tab: 'Nearby Donors' },
                                        { label: 'Search Organ', icon: Search, color: '#7c3aed', bg: '#fdf4ff', tab: 'Organ Search' },
                                        { label: 'Pre-book Ambulance', icon: CalendarClock, color: '#ea580c', bg: '#fff7ed', tab: 'Pre-book Ambulance' },
                                    ].map(item => (
                                        <button key={item.tab} onClick={() => setActiveTab(item.tab)}
                                            style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', background: item.bg, border: 'none', borderRadius: 10, cursor: 'pointer', fontWeight: 600, fontSize: '0.85rem', color: item.color, transition: 'all .2s', textAlign: 'left' }}>
                                            <item.icon size={16} />
                                            {item.label}
                                            <ChevronRight size={14} style={{ marginLeft: 'auto' }} />
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Donation Impact */}
                            <div className="card" style={{ background: 'linear-gradient(160deg, #1e293b, #0f172a)', color: '#fff' }}>
                                <h3 style={{ margin: '0 0 16px', fontSize: '1rem', fontWeight: 700, color: '#f1f5f9', display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <Heart size={18} color="#f43f5e" /> Your Impact
                                </h3>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                                    {[
                                        { label: 'Lives Touched', value: stats.total_donations * 3, color: '#f43f5e' },
                                        { label: 'Pending Requests', value: incomingRequests.filter(r => r.status === 'pending').length, color: '#fbbf24' },
                                        { label: 'Organ Requests', value: myOrganRequests.length, color: '#34d399' },
                                        { label: 'Blood Requests', value: myBloodRequests.length, color: '#60a5fa' },
                                    ].map(item => (
                                        <div key={item.label} style={{ background: 'rgba(255,255,255,0.07)', borderRadius: 10, padding: '12px 14px' }}>
                                            <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.05em' }}>{item.label}</div>
                                            <div style={{ fontSize: '1.6rem', fontWeight: 900, color: item.color, lineHeight: 1.2 }}>{item.value}</div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Availability + Nearby Camps Strip */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                            {/* Availability Card */}
                            <div className="card" style={{ borderLeft: '4px solid #16a34a' }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <div>
                                        <h3 style={{ margin: '0 0 4px', fontSize: '0.95rem', fontWeight: 700, color: '#1e293b' }}>Availability Status</h3>
                                        <p style={{ margin: 0, fontSize: '0.82rem', color: '#64748b' }}>
                                            {stats.is_available ? '✅ Visible in donor search results' : '🔴 Hidden from search results'}
                                        </p>
                                    </div>
                                    <label className="switch">
                                        <input type="checkbox" checked={stats.is_available} onChange={() => toggleAvailability()} />
                                        <span className="slider"></span>
                                    </label>
                                </div>
                            </div>

                            {/* Ambulance Status */}
                            <div className="card" style={{ borderLeft: '4px solid #ea580c', cursor: 'pointer' }} onClick={() => setActiveTab('Ambulance')}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                                    <div style={{ width: 44, height: 44, borderRadius: '50%', background: '#fff7ed', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                        <Ambulance size={20} color="#ea580c" />
                                    </div>
                                    <div style={{ flex: 1 }}>
                                        <h3 style={{ margin: '0 0 4px', fontSize: '0.95rem', fontWeight: 700, color: '#1e293b' }}>Ambulance</h3>
                                        <p style={{ margin: 0, fontSize: '0.82rem', color: myAmbulance?.status === 'active' ? '#16a34a' : '#64748b' }}>
                                            {myAmbulance?.status === 'active' ? `✅ Connected: ${myAmbulance.name}` : 'No ambulance connected yet'}
                                        </p>
                                    </div>
                                    <ChevronRight size={16} color="#94a3b8" />
                                </div>
                            </div>
                        </div>
                    </div>
                );

            // ===== NEW: BLOOD GROUPS SECTION =====
            case 'Blood Groups':
                return (
                    <div className="section-content animate-fade-in">
                        <h1>Manage Blood Groups</h1>
                        <p className="text-gray-500 mb-6">Select all blood groups you or your family members can donate. Toggle your availability to appear in search results.</p>

                        {/* Availability Toggle */}
                        <div className="card mb-6" style={{ borderLeft: '4px solid #3b82f6' }}>
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="m-0 mb-1">Availability Status</h3>
                                    <p className="text-sm text-gray-500 m-0">
                                        {stats.is_available
                                            ? '✅ You are visible in donor search results'
                                            : '🔴 You are hidden from search results'}
                                    </p>
                                </div>
                                <label className="switch">
                                    <input
                                        type="checkbox"
                                        checked={stats.is_available}
                                        onChange={e => handleToggleAvailability(e.target.checked)}
                                    />
                                    <span className="slider"></span>
                                </label>
                            </div>
                        </div>

                        {/* Blood Group Multi-Select */}
                        <div className="card mb-6">
                            <h3 className="mb-4">Select Your Blood Groups</h3>
                            <p className="text-sm text-gray-500 mb-4">Click to toggle. Selected groups will be shown to receivers searching for donors.</p>
                            <div className="flex flex-wrap gap-3 mb-6">
                                {ALL_BLOOD_GROUPS.map(bg => (
                                    <button
                                        key={bg}
                                        onClick={() => handleToggleBloodGroup(bg)}
                                        style={{
                                            padding: '10px 20px',
                                            borderRadius: '50px',
                                            fontWeight: 'bold',
                                            fontSize: '15px',
                                            border: bloodGroups.includes(bg) ? '2px solid #dc2626' : '2px solid #e5e7eb',
                                            background: bloodGroups.includes(bg) ? '#dc2626' : '#f9fafb',
                                            color: bloodGroups.includes(bg) ? '#fff' : '#374151',
                                            cursor: 'pointer',
                                            transition: 'all 0.2s ease',
                                            transform: bloodGroups.includes(bg) ? 'scale(1.05)' : 'scale(1)'
                                        }}
                                    >
                                        {bloodGroups.includes(bg) ? '✓ ' : ''}{bg}
                                    </button>
                                ))}
                            </div>
                            {bloodGroups.length > 0 && (
                                <div className="p-3 bg-red-50 rounded-lg mb-4">
                                    <p className="text-sm text-red-700 font-semibold m-0">
                                        Selected: {bloodGroups.join(', ')}
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Additional Members */}
                        <div className="card mb-6">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="m-0">Additional Members</h3>
                                <button
                                    className="primary-btn"
                                    style={{ padding: '8px 16px', fontSize: '14px' }}
                                    onClick={() => setShowAddMember(!showAddMember)}
                                >
                                    <PlusCircle size={16} style={{ display: 'inline', marginRight: '6px' }} />
                                    Add Member
                                </button>
                            </div>
                            <p className="text-sm text-gray-500 mb-4">Register family members who can also donate blood under your account.</p>

                            {showAddMember && (
                                <div className="p-4 bg-blue-50 rounded-xl mb-4 border border-blue-200">
                                    <h4 className="mb-3 text-blue-800">New Member Details</h4>
                                    <div className="grid-2 gap-4 mb-3">
                                        <div className="form-group">
                                            <label>Full Name *</label>
                                            <input
                                                type="text"
                                                className="form-control"
                                                placeholder="Member's full name"
                                                value={newMemberForm.name}
                                                onChange={e => setNewMemberForm({ ...newMemberForm, name: sanitizeName(e.target.value) })}
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label>Age *</label>
                                            <input
                                                type="number"
                                                className="form-control"
                                                placeholder="Age"
                                                value={newMemberForm.age}
                                                onChange={e => setNewMemberForm({ ...newMemberForm, age: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                    <div className="grid-2 gap-4 mb-4">
                                        <div className="form-group">
                                            <label>Blood Group *</label>
                                            <select
                                                className="form-control"
                                                value={newMemberForm.blood_group}
                                                onChange={e => setNewMemberForm({ ...newMemberForm, blood_group: e.target.value })}
                                            >
                                                <option value="">Select Blood Group</option>
                                                {ALL_BLOOD_GROUPS.map(bg => <option key={bg} value={bg}>{bg}</option>)}
                                            </select>
                                        </div>
                                        <div className="form-group">
                                            <label>Health Notes</label>
                                            <input
                                                type="text"
                                                className="form-control"
                                                placeholder="Any health conditions (optional)"
                                                value={newMemberForm.health_notes}
                                                onChange={e => setNewMemberForm({ ...newMemberForm, health_notes: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                    <div className="flex gap-3">
                                        <button className="primary-btn" onClick={handleAddMember}>Add Member</button>
                                        <button className="secondary-btn" onClick={() => setShowAddMember(false)}>Cancel</button>
                                    </div>
                                </div>
                            )}

                            {additionalMembers.length === 0 ? (
                                <div className="text-center py-8 text-gray-400">
                                    <Users size={40} className="mx-auto mb-2 opacity-40" />
                                    <p>No additional members added yet.</p>
                                </div>
                            ) : (
                                <div className="grid-2 gap-4">
                                    {additionalMembers.map((member, idx) => (
                                        <div key={idx} className="card" style={{ border: '1px solid #e5e7eb', padding: '16px' }}>
                                            <div className="flex justify-between items-start">
                                                <div>
                                                    <h4 className="m-0 mb-1">{member.name}</h4>
                                                    <p className="text-sm text-gray-500 m-0">Age: {member.age}</p>
                                                    <span style={{
                                                        display: 'inline-block',
                                                        marginTop: '6px',
                                                        padding: '2px 10px',
                                                        background: '#dc2626',
                                                        color: '#fff',
                                                        borderRadius: '50px',
                                                        fontWeight: 'bold',
                                                        fontSize: '13px'
                                                    }}>{member.blood_group}</span>
                                                    {member.health_notes && (
                                                        <p className="text-xs text-gray-400 mt-2 m-0">📋 {member.health_notes}</p>
                                                    )}
                                                </div>
                                                <button
                                                    onClick={() => handleRemoveMember(idx)}
                                                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ef4444' }}
                                                >
                                                    <X size={18} />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Save Button */}
                        <button
                            className="primary-btn w-full py-3 text-lg font-bold"
                            onClick={handleSaveBloodGroups}
                            disabled={bgSaving}
                        >
                            {bgSaving ? 'Saving...' : '💾 Save Blood Groups & Members'}
                        </button>
                    </div>
                );

            // ===== ENHANCED: INCOMING REQUESTS SECTION =====
            case 'Incoming Requests':
                return (
                    <div className="section-content animate-fade-in">
                        <div className="flex items-center justify-between mb-6">
                            <div>
                                <h1 className="m-0">Incoming Blood Requests</h1>
                                <p className="text-gray-500 m-0 mt-1">From receivers &amp; hospitals - Critical requests shown first</p>
                            </div>
                            <button className="secondary-btn" onClick={fetchIncomingRequests} disabled={incomingLoading}>
                                {incomingLoading ? 'Refreshing...' : '🔄 Refresh'}
                            </button>
                        </div>

                        {chatRequestId && (
                            <BloodRequestChatPanel
                                requestId={chatRequestId}
                                currentUser={user}
                                onClose={() => setChatRequestId(null)}
                            />
                        )}

                        {incomingLoading ? (
                            <div className="flex-center h-40"><div className="loader"></div></div>
                        ) : incomingRequests.length === 0 ? (
                            <div className="card text-center py-20">
                                <AlertCircle size={48} className="text-gray-300 mx-auto mb-4" />
                                <h3 className="text-gray-400">No incoming requests yet</h3>
                                <p className="text-gray-400 text-sm">When receivers or hospitals select you, requests appear here sorted by urgency.</p>
                            </div>
                        ) : (
                            <div className="grid-2 gap-5">
                                {incomingRequests.map(req => {
                                    const urgencyColors = { Critical: { bg: '#fef2f2', border: '#dc2626', badge: '#dc2626', badgeBg: '#fee2e2' }, High: { bg: '#fffbeb', border: '#f59e0b', badge: '#b45309', badgeBg: '#fef3c7' }, Normal: { bg: '#f0fdf4', border: '#22c55e', badge: '#15803d', badgeBg: '#dcfce7' } };
                                    const uc = urgencyColors[req.urgency] || urgencyColors.Normal;
                                    const statusColor = req.status === 'pending' ? '#f97316' : req.status === 'accepted' ? '#3b82f6' : '#22c55e';
                                    const statusBg = req.status === 'pending' ? '#fff7ed' : req.status === 'accepted' ? '#eff6ff' : '#f0fdf4';
                                    const sourceLabel = req.source === 'hospital' ? '🏥 Hospital' : req.source === 'receiver' ? '👤 Receiver' : req.source === 'donor' ? '🩸 Donor' : '👤 User';
                                    const sourceColor = req.source === 'hospital' ? '#1d4ed8' : req.source === 'receiver' ? '#6d28d9' : '#dc2626';
                                    const sourceBg = req.source === 'hospital' ? '#dbeafe' : req.source === 'receiver' ? '#ede9fe' : '#fee2e2';
                                    
                                    return (
                                        <div key={req._id} className="card" style={{ borderLeft: `4px solid ${uc.border}`, background: uc.bg }}>
                                            {/* Header */}
                                            <div className="flex justify-between items-start mb-3">
                                                <div>
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <h3 className="m-0 text-lg font-bold text-gray-800">{req.receiver_name}</h3>
                                                        <span style={{ padding: '2px 8px', borderRadius: '50px', fontSize: '11px', fontWeight: '700', background: sourceBg, color: sourceColor }}>
                                                            {sourceLabel}
                                                        </span>
                                                    </div>
                                                    <p className="text-sm text-gray-500 m-0 flex items-center gap-1">
                                                        <Phone size={12} /> {req.receiver_phone}
                                                    </p>
                                                </div>
                                                <div className="flex flex-col items-end gap-1">
                                                    <span style={{ padding: '3px 10px', borderRadius: '50px', fontWeight: 'bold', fontSize: '11px', background: uc.badgeBg, color: uc.badge }}>⚡ {req.urgency}</span>
                                                    <span style={{ padding: '3px 10px', borderRadius: '50px', fontWeight: '600', fontSize: '11px', background: statusBg, color: statusColor, textTransform: 'capitalize' }}>{req.status}</span>
                                                </div>
                                            </div>

                                            {/* Details */}
                                            <div className="space-y-1 mb-3 p-3 bg-white rounded-lg">
                                                <div className="flex items-center gap-2 text-sm">
                                                    <span style={{ fontWeight: 'bold', color: '#dc2626', fontSize: '15px' }}>🩸 {req.searched_blood_group}</span>
                                                    {req.units && <span className="text-gray-500">• {req.units} unit(s)</span>}
                                                </div>
                                                {req.hospital && <p className="text-sm text-gray-600 m-0 flex items-center gap-1"><Building2 size={13} /> {req.hospital}</p>}
                                                <p className="text-sm text-gray-600 m-0 flex items-center gap-1"><MapPin size={13} /> {req.district}</p>
                                                <p className="text-xs text-gray-400 m-0 flex items-center gap-1"><Calendar size={12} /> {req.created_at ? new Date(req.created_at).toLocaleString() : 'N/A'}</p>
                                                {req.notes && <p className="text-xs text-gray-500 mt-1 m-0 italic">📋 {req.notes}</p>}
                                                
                                                {/* Profile Selection (if multiple profiles exist) */}
                                                {!req.log_id && (req.status === 'pending' || req.status === 'Pending') && donorProfiles.length > 1 && (
                                                    <div className="mb-2 px-1">
                                                        <label className="text-xs text-gray-500 block mb-1">Select Donor Profile:</label>
                                                        <select
                                                            className="input-field w-full"
                                                            style={{ padding: '6px 10px', fontSize: '12px', height: 'auto', background: 'white' }}
                                                            value={selectedDonorProfile[req._id] || selectedDonorProfile['default'] || donorProfiles.find(p => p.type === 'main')?.id || ''}
                                                            onChange={(e) => setSelectedDonorProfile(prev => ({ ...prev, [req._id]: e.target.value }))}
                                                        >
                                                            {donorProfiles.map(p => (
                                                                <option key={p.id} value={p.id}>{p.name} ({p.blood_group})</option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Actions */}
                                            <div className="flex gap-2 border-t pt-3">
                                                {/* For receiver-initiated searches (log_id) */}
                                                {req.log_id && req.status === 'pending' && (
                                                    <button className="primary-btn flex-1" style={{ background: '#3b82f6', fontSize: '13px', padding: '8px' }} onClick={() => handleUpdateIncomingStatus(req.log_id, 'accepted')}>✓ Accept</button>
                                                )}
                                                {req.log_id && req.status === 'accepted' && (
                                                    <>
                                                        <button 
                                                            className="vol-action-btn vol-btn-msg flex-1" 
                                                            style={{ fontSize: '13px', padding: '8px' }}
                                                            onClick={() => setChatRequestId(req.log_id || req._id)}
                                                        >
                                                            💬 Chat
                                                        </button>
                                                        <button className="primary-btn flex-1" style={{ background: '#22c55e', fontSize: '13px', padding: '8px' }} onClick={() => handleUpdateIncomingStatus(req.log_id, 'completed')}>✅ Complete</button>
                                                    </>
                                                )}

                                                {/* For hospital/emergency requests (no log_id) */}
                                                {!req.log_id && (req.status === 'pending' || req.status === 'Pending') && (
                                                    <button className="primary-btn flex-1" style={{ background: '#3b82f6', fontSize: '13px', padding: '8px' }} onClick={() => handleAcceptRequest(req._id)}>✓ Accept</button>
                                                )}
                                                {!req.log_id && (req.status === 'accepted' || req.status === 'Accepted' || req.status === 'Processing' || req.status === 'processing') && (
                                                    <>
                                                        <button 
                                                            className="vol-action-btn vol-btn-msg flex-1" 
                                                            style={{ fontSize: '13px', padding: '8px' }}
                                                            onClick={() => setChatRequestId(req.log_id || req._id)}
                                                        >
                                                            💬 Chat
                                                        </button>
                                                        <button className="primary-btn flex-1" style={{ background: '#22c55e', fontSize: '13px', padding: '8px' }} onClick={() => handleCompleteBloodRequest(req._id)}>✅ Complete</button>
                                                    </>
                                                )}

                                                {req.status === 'completed' && <div className="flex-1 text-center py-2 text-green-600 font-semibold text-sm">✅ Completed</div>}
                                                {req.log_id && req.status === 'completed' && (
                                                    <button className="secondary-btn flex-1 flex-center" style={{ color: '#ef4444', borderColor: '#fee2e2', background: '#fef2f2', padding: '8px' }} onClick={() => handleDeleteIncomingRequest(req.log_id)} title="Delete Request from Dashboard">
                                                        <Trash2 size={16} />
                                                    </button>
                                                )}
                                                {!req.log_id && req.status === 'pending' && <div className="flex-1 text-center py-2 text-blue-600 font-semibold text-sm">📋 View &amp; Contact</div>}
                                                <a href={`tel:${req.receiver_phone}`} className="secondary-btn text-center" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px', padding: '8px 12px', fontSize: '13px' }}>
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
                        <h1>My Blood Donation History</h1>
                        <p className="text-gray-500 mb-6">All blood donation interactions tracked through the system.</p>

                        {bloodHistory.length === 0 ? (
                            <div className="card text-center py-20">
                                <History size={48} className="text-gray-300 mx-auto mb-4" />
                                <h3 className="text-gray-400">No blood history yet</h3>
                                <p className="text-gray-400 text-sm">Your donation interactions will appear here once receivers select you.</p>
                            </div>
                        ) : (
                            <div className="card p-0 overflow-hidden">
                                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                    <thead>
                                        <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e5e7eb' }}>
                                            <th style={{ padding: '14px 16px', textAlign: 'left', fontSize: '13px', color: '#6b7280', fontWeight: '600' }}>Receiver</th>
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
                                                    <td style={{ padding: '14px 16px', fontWeight: '500' }}>{item.receiver_name}</td>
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
                                    style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#dc2626', color: '#fff', border: 'none', borderRadius: 10, padding: '10px 20px', fontWeight: 700, fontSize: '0.875rem', cursor: 'pointer' }}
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
                                        <div style={{ width: 100, height: 100, borderRadius: '50%', margin: '0 auto 16px', overflow: 'hidden', background: 'linear-gradient(135deg, #dc2626, #b91c1c)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                            {profilePhotoPath ? (
                                                <img
                                                    src={buildUrl(profilePhotoPath)}
                                                    alt="Profile"
                                                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                                />
                                            ) : (
                                                <span style={{ color: '#fff', fontWeight: 900, fontSize: '2rem' }}>
                                                    {user?.full_name ? user.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() : 'U'}
                                                </span>
                                            )}
                                        </div>
                                        <div style={{ fontWeight: 700, fontSize: '1rem', color: '#1e293b' }}>{user?.full_name || 'Donor'}</div>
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
                                            { label: 'Blood Group', value: stats.blood_group || '-', icon: Droplet, color: '#dc2626' },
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
                                            This section is <strong>view-only</strong>. To update your details, visit <button onClick={() => setActiveTab('Settings')} style={{ background: 'none', border: 'none', color: '#dc2626', fontWeight: 700, cursor: 'pointer', padding: 0, fontSize: '0.8rem', textDecoration: 'underline' }}>Account Settings</button>.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                );

            case 'Nearby Donors':
                return (
                    <div className="section-content animate-fade-in">
                        <div className="flex items-center justify-between mb-6">
                            <div>
                                <h1 className="m-0">Nearby Blood Donors</h1>
                                <p className="text-gray-500 m-0 mt-1">Find donors with matching blood groups in your area.</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                                <Filter size={16} className="text-gray-400" />
                                <span className="text-sm font-semibold text-gray-600">Filter by District:</span>

                            <select
                                className="form-control"
                                style={{ width: '220px', fontSize: '14px' }}
                                value={donorDistrictFilter}
                                onChange={e => setDonorDistrictFilter(e.target.value)}
                            >
                                <option value="">All Districts</option>
                                {KERALA_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
                            </select>
                            {donorDistrictFilter && (
                                <button className="text-sm text-red-600 hover:underline font-semibold" onClick={() => setDonorDistrictFilter('')}>Clear</button>
                            )}
                            <span className="text-sm text-gray-400 ml-auto">{enhancedDonors.length} donor(s) found</span>
                        </div>

                        {enhancedDonorsLoading ? (
                            <div className="flex-center h-48"><div className="loader"></div></div>
                        ) : enhancedDonors.length === 0 ? (
                            <div className="card text-center py-20">
                                <Users size={48} className="text-gray-300 mx-auto mb-4" />
                                <h3 className="text-gray-400">No donors found with your blood type</h3>
                                <p className="text-gray-400 text-sm">Try clearing the district filter or check back later.</p>
                            </div>
                        ) : (
                            <div className="grid-3 gap-5">
                                {enhancedDonors.map(donor => (
                                    <div key={donor.donor_id} className="card text-center" style={{ transition: 'all 0.2s', cursor: 'default' }}>
                                        {/* Avatar */}
                                        <div style={{ width: '72px', height: '72px', borderRadius: '50%', background: 'linear-gradient(135deg, #dc2626, #b91c1c)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px', color: '#fff', fontWeight: 'bold', fontSize: '22px', overflow: 'hidden' }}>
                                            {donor.profile_photo ? (
                                                <img src={donor.profile_photo.startsWith('http') ? donor.profile_photo : `${backendUrl}/${donor.profile_photo}`} alt={donor.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                            ) : (
                                                donor.name?.charAt(0)?.toUpperCase() || '?'
                                            )}
                                        </div>

                                        <h4 className="m-0 font-bold text-gray-800">{donor.name}</h4>

                                        {/* Blood groups */}
                                        <div className="flex flex-wrap gap-1 justify-center mt-2 mb-2">
                                            {donor.blood_groups.map(bg => (
                                                <span key={bg} style={{ padding: '2px 8px', borderRadius: '50px', background: '#dc2626', color: '#fff', fontWeight: 'bold', fontSize: '11px' }}>{bg}</span>
                                            ))}
                                        </div>

                                        <p className="text-sm text-gray-500 flex items-center justify-center gap-1 mb-1">
                                            <MapPin size={13} /> {donor.place ? `${donor.place}, ` : ''}{donor.district}
                                        </p>

                                        <div className={`text-xs font-semibold mb-4 flex items-center justify-center gap-1 ${donor.is_available ? 'text-green-600' : 'text-gray-400'}`}>
                                            <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: donor.is_available ? '#22c55e' : '#9ca3af', display: 'inline-block' }}></span>
                                            {donor.is_available ? 'Available' : 'Unavailable'}
                                        </div>

                                        {/* Actions */}
                                        <div className="flex gap-2 border-t pt-3">
                                            <a href={`tel:${donor.phone}`} className="secondary-btn flex-1 text-xs flex items-center justify-center gap-1" style={{ textDecoration: 'none', padding: '8px' }}>
                                                <Phone size={13} /> Call
                                            </a>
                                            <button
                                                className="primary-btn flex-1 text-xs flex items-center justify-center gap-1"
                                                style={{ padding: '8px', background: '#7c3aed' }}
                                                onClick={() => openChat(donor)}
                                            >
                                                <MessageCircle size={13} /> Connect
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Chat Modal */}
                        {activeChatDonor && (
                            <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={closeChat}>
                                <div style={{ background: '#fff', borderRadius: '20px', width: '440px', maxWidth: '95vw', height: '600px', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }} onClick={e => e.stopPropagation()}>
                                    {/* Chat Header */}
                                    <div style={{ background: 'linear-gradient(135deg, #7c3aed, #6d28d9)', padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                                        <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 'bold', fontSize: '16px' }}>
                                            {activeChatDonor.name?.charAt(0)?.toUpperCase()}
                                        </div>
                                        <div className="flex-1">
                                            <h4 className="m-0 text-white font-bold">{activeChatDonor.name}</h4>
                                            <p className="m-0 text-purple-200 text-xs">{activeChatDonor.blood_groups?.join(', ')} • {activeChatDonor.district}</p>
                                        </div>
                                        <button onClick={closeChat} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', padding: '4px' }}><X size={20} /></button>
                                    </div>

                                    {/* Messages */}
                                    <div style={{ flex: 1, overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: '8px', background: '#f8fafc' }}>
                                        {chatMessages.length === 0 ? (
                                            <div style={{ textAlign: 'center', marginTop: '40px', color: '#9ca3af' }}>
                                                <MessageCircle size={36} style={{ margin: '0 auto 8px' }} />
                                                <p style={{ fontSize: '14px' }}>No messages yet. Say hello! 👋</p>
                                            </div>
                                        ) : (
                                            chatMessages.map(msg => (
                                                <div key={msg._id} style={{ display: 'flex', justifyContent: msg.is_mine ? 'flex-end' : 'flex-start' }}>
                                                    <div style={{ maxWidth: '75%', padding: '10px 14px', borderRadius: msg.is_mine ? '18px 18px 4px 18px' : '18px 18px 18px 4px', background: msg.is_mine ? 'linear-gradient(135deg, #7c3aed, #6d28d9)' : '#fff', color: msg.is_mine ? '#fff' : '#1f2937', fontSize: '14px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
                                                        <p style={{ margin: 0 }}>{msg.message}</p>
                                                        <p style={{ margin: '4px 0 0', fontSize: '10px', opacity: 0.7, textAlign: 'right' }}>{msg.created_at ? new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</p>
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                    </div>

                                    {/* Input */}
                                    <div style={{ padding: '12px 16px', borderTop: '1px solid #e5e7eb', display: 'flex', gap: '8px', background: '#fff' }}>
                                        <input
                                            type="text"
                                            placeholder="Type a message..."
                                            value={chatInput}
                                            onChange={e => setChatInput(e.target.value)}
                                            onKeyDown={e => e.key === 'Enter' && sendChatMessage()}
                                            style={{ flex: 1, padding: '10px 14px', borderRadius: '25px', border: '2px solid #e5e7eb', fontSize: '14px', outline: 'none' }}
                                        />
                                        <button
                                            onClick={sendChatMessage}
                                            disabled={!chatInput.trim()}
                                            style={{ width: '44px', height: '44px', borderRadius: '50%', background: chatInput.trim() ? '#7c3aed' : '#e5e7eb', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: chatInput.trim() ? 'pointer' : 'not-allowed', color: '#fff', transition: 'all 0.2s' }}
                                        >
                                            <Send size={18} />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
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
                                onChange={e => { setCampDistrictFilter(e.target.value); fetchCamps(e.target.value); }}
                            >
                                <option value="">All Districts</option>
                                {KERALA_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
                            </select>
                            {campDistrictFilter && (
                                <button className="text-sm text-red-600 hover:underline font-semibold" onClick={() => { setCampDistrictFilter(''); fetchCamps(''); }}>Clear</button>
                            )}
                            <span className="text-sm text-gray-400 ml-auto">{camps.length} camp(s) found</span>
                        </div>

                        {camps.length === 0 ? (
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
                            <button className="secondary-btn" onClick={() => fetchCamps(campDistrictFilter)}>
                                🔄 Refresh
                            </button>
                        </div>

                        {savedCamps.length === 0 ? (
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
                                        <input type="text" name="name" className={`form-control ${realTimeErrors.requestName ? 'border-red-500' : ''}`} placeholder="Full name" value={requestForm.name} onChange={handleBloodRequestInputChange} />
                                        {realTimeErrors.requestName && <p style={{ color: 'red', fontSize: '0.7rem', marginTop: 4 }}>{realTimeErrors.requestName}</p>}
                                    </div>
                                    <div className="form-group">
                                        <label>Contact Number</label>
                                        <input type="tel" name="phone" className={`form-control ${realTimeErrors.requestPhone ? 'border-red-500' : ''}`} placeholder="Contact number" value={requestForm.phone} onChange={handleBloodRequestInputChange} />
                                        {realTimeErrors.requestPhone && <p style={{ color: 'red', fontSize: '0.7rem', marginTop: 4 }}>{realTimeErrors.requestPhone}</p>}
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
                                            {KERALA_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
                                        </select>
                                    </div>
                                </div>

                                <div className="grid-2">
                                    <div className="form-group">
                                        <label>Blood Type Required</label>
                                        <select className="form-control" value={requestForm.bloodGroup} onChange={e => setRequestForm({ ...requestForm, bloodGroup: e.target.value })}>
                                            <option value="">Select Group</option>
                                            {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map(bg => <option key={bg} value={bg}>{bg}</option>)}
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
                        {/* Chat Panel Overlay */}
                        {chatRequestId && (
                            <BloodRequestChatPanel
                                requestId={chatRequestId}
                                currentUser={user}
                                onClose={() => setChatRequestId(null)}
                            />
                        )}

                        <div className="flex-between mb-6">
                            <div>
                                <h1 className="m-0">My Blood Requests</h1>
                                <p className="text-gray-500 m-0 mt-1">Track your requests and chat with the acceptor.</p>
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
            case 'Donation History':
                return (
                    <div className="section-content">
                        <h1>My Donation History</h1>
                        <div className="timeline mt-8">
                            {history.map(item => (
                                <div key={item._id} className="timeline-item">
                                    <div className="timeline-dot"></div>
                                    <div className="history-details">
                                        <span className="text-xs font-bold text-gray-400 capitalize">{item.created_at?.split('T')[0]}</span>
                                        <h4 className="m-0">{item.type || 'Blood Donation'}</h4>
                                        <p className="m-0 text-sm text-gray-600">Status: <span className={`font-bold ${item.status === 'accepted' ? 'text-green-600' : 'text-red-500'}`}>{item.status}</span></p>
                                        <button className="text-blue-600 text-xs font-bold mt-2 hover:underline" onClick={() => setSelectedItemDetails(item)}>View Details →</button>
                                    </div>
                                </div>
                            ))}
                            {history.length === 0 && <p>No history available.</p>}
                        </div>
                    </div>
                );

            case 'Settings':
                return (
                    <div className="section-content animate-fade-in py-6">
                        <div className="max-w-4xl mx-auto">
                            <h1 style={{ marginBottom: 6, fontSize: '1.6rem', fontWeight: 900, color: '#1e293b' }}>Account Settings</h1>
                            <p style={{ color: '#64748b', marginBottom: 28, fontSize: '0.875rem' }}>Manage your profile, documents, and account security.</p>

                            {/* ── Availability ── */}
                            <div className="card shadow-sm p-6 border border-slate-100 mb-6">
                                <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: 4, color: '#1e293b' }}>Profile Availability</h3>
                                <p className="text-gray-500 text-sm mb-4">Toggle your availability to appear in search results for hospitals and receivers.</p>
                                <div className="flex-between p-4 bg-gray-50 rounded-lg">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-3 h-3 rounded-full ${stats.is_available ? 'bg-green-500' : 'bg-gray-400'}`}></div>
                                        <span className="font-semibold">{stats.is_available ? 'Available for Donation' : 'Currently Unavailable'}</span>
                                    </div>
                                    <label className="switch">
                                        <input type="checkbox" checked={stats.is_available} onChange={toggleAvailability} />
                                        <span className="slider"></span>
                                    </label>
                                </div>
                            </div>

                            {/* ── Profile Picture ── */}
                            <div className="card shadow-sm p-6 border border-slate-100 mb-6">
                                <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: 4, color: '#1e293b', display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <Camera size={18} color="#2563eb" /> Profile Picture
                                </h3>
                                <p className="text-gray-500 text-sm mb-5">View your current profile picture or upload a new one.</p>

                                {/* Current preview */}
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
                                                {user?.full_name ? user.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() : 'U'}
                                            </span>
                                        )}
                                    </div>
                                    <div style={{ flex: 1 }}>
                                        <div style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.9rem' }}>{user?.full_name || 'Donor'}</div>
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
                                            <input type="text" name="fullName" className={`form-control ${realTimeErrors.fullName ? 'border-red-500' : ''}`} style={{ background: '#f8fafc' }} value={profileForm.fullName} onChange={handleProfileInputChange} placeholder="Your full name" />
                                            {realTimeErrors.fullName && <p style={{ color: 'red', fontSize: '0.7rem', marginTop: 4 }}>{realTimeErrors.fullName}</p>}
                                        </div>
                                        <div className="form-group">
                                            <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Phone Number</label>
                                            <input type="tel" name="phone" className={`form-control ${realTimeErrors.phone ? 'border-red-500' : ''}`} style={{ background: '#f8fafc' }} value={profileForm.phone} onChange={handleProfileInputChange} placeholder="Your contact number" />
                                            {realTimeErrors.phone && <p style={{ color: 'red', fontSize: '0.7rem', marginTop: 4 }}>{realTimeErrors.phone}</p>}
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="form-group">
                                            <label className="block text-xs font-bold text-slate-500 uppercase mb-2">District</label>
                                            <select className="form-control" style={{ background: '#f8fafc' }} value={profileForm.district} onChange={e => setProfileForm({ ...profileForm, district: e.target.value })}>
                                                <option value="">Select District</option>
                                                {KERALA_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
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
                                            style={{ padding: '12px 30px', background: 'linear-gradient(135deg, #dc2626, #b91c1c)', display: 'inline-flex', alignItems: 'center', gap: 8 }}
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
                                                className="absolute right-3 top-3 text-gray-500 hover:text-gray-800"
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
                                                className="absolute right-3 top-3 text-gray-500 hover:text-gray-800"
                                                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                            >
                                                {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                                <div className="mt-4 flex justify-end">
                                    <button className="primary-btn" style={{ background: '#334155', padding: '11px 28px' }} onClick={handlePasswordUpdate}>Update Password</button>
                                </div>
                            </div>
                        </div>
                    </div>
                );

            case 'Ambulance':
                return (
                    <div className="section-content animate-fade-in py-6">
                        <h1 style={{ marginBottom: 24, fontSize: '1.6rem', fontWeight: 900, color: '#1e293b' }}>Emergency Ambulance</h1>
                        {myAmbulance ? (
                            <div className="card" style={{ borderLeft: '5px solid #ea580c', padding: '24px', background: '#fff7ed' }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                                        <div style={{ padding: 16, background: '#ffedd5', borderRadius: '50%', color: '#ea580c' }}><Siren size={32} /></div>
                                        <div>
                                            <h3 style={{ margin: 0, fontSize: '1.4rem', color: '#9a3412' }}>{myAmbulance.name}</h3>
                                            <p style={{ margin: '4px 0 0', color: '#b45309' }}>📍 {myAmbulance.place}, {myAmbulance.district}</p>
                                            {myAmbulance.vehicle_number && <p style={{ margin: '4px 0 0', fontWeight: 700, color: '#ea580c' }}>🚑 {myAmbulance.vehicle_number}</p>}
                                        </div>
                                    </div>
                                    <div style={{ textAlign: 'right' }}>
                                        <span style={{ fontSize: '0.8rem', fontWeight: 800, padding: '6px 14px', borderRadius: 20, background: myAmbulance.status === 'active' ? '#dcfce7' : '#fef3c7', color: myAmbulance.status === 'active' ? '#16a34a' : '#b45309', textTransform: 'uppercase' }}>
                                            {myAmbulance.status === 'active' ? '✓ Connected' : '⏳ Pending Acceptance'}
                                        </span>
                                    </div>
                                </div>
                                <div style={{ marginTop: 24, paddingTop: 20, borderTop: '1px solid #fed7aa', display: 'flex', gap: 12 }}>
                                    {myAmbulance.phone && (
                                        <a href={`tel:${myAmbulance.phone}`} style={{ textDecoration: 'none', background: '#16a34a', color: '#fff', padding: '10px 20px', borderRadius: 8, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                                            <Phone size={16} /> Call Driver
                                        </a>
                                    )}
                                    <button onClick={unassignAmbulance} style={{ background: '#fee2e2', color: '#dc2626', border: 'none', padding: '10px 20px', borderRadius: 8, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                                        <Link2Off size={16} /> Unassign
                                    </button>
                                </div>
                                {myAmbulance.status === 'pending' && (
                                    <div style={{ marginTop: 16, fontSize: '0.85rem', color: '#b45309', background: '#fef3c7', padding: '10px', borderRadius: 8, textAlign: 'center' }}>
                                        Waiting for the ambulance driver to accept your connection request. They will be notified automatically.
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="card">
                                <h3 style={{ fontSize: '1.1rem', color: '#334155', marginBottom: 20 }}>Search for an Ambulance Unit</h3>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase mb-2">District</label>
                                        <select className="form-control" value={ambuSearchDistrict} onChange={e => setAmbuSearchDistrict(e.target.value)}>
                                            <option value="">Select District</option>
                                            {KERALA_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Place (Optional)</label>
                                        <input className="form-control" placeholder="City or Town" value={ambuSearchPlace} onChange={e => setAmbuSearchPlace(e.target.value)} onKeyDown={e => e.key === 'Enter' && searchAmbulanceUsers()} />
                                    </div>
                                </div>
                                <button className="primary-btn mt-6" style={{ background: '#ea580c' }} onClick={searchAmbulanceUsers} disabled={ambuSearchLoading}>
                                    {ambuSearchLoading ? 'Searching...' : 'Search Available Ambulances'}
                                </button>
                            </div>
                        )}

                        {!myAmbulance && ambuSearchResults.length > 0 && (
                            <div style={{ marginTop: 32 }}>
                                <h3 style={{ fontSize: '1.1rem', color: '#1e293b', marginBottom: 16 }}>Found Ambulances ({ambuSearchResults.length})</h3>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 20 }}>
                                    {ambuSearchResults.map(ambu => (
                                        <div key={ambu._id} className="card shadow-sm" style={{ borderLeft: '4px solid #ea580c' }}>
                                            <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
                                                <div style={{ background: '#fff7ed', color: '#ea580c', padding: 12, borderRadius: 10, alignSelf: 'flex-start' }}><Siren size={24} /></div>
                                                <div>
                                                    <h4 style={{ margin: 0, fontSize: '1.1rem', color: '#1e293b' }}>{ambu.name}</h4>
                                                    <p style={{ margin: '2px 0 0', color: '#64748b', fontSize: '0.85rem' }}>📍 {ambu.place}, {ambu.district}</p>
                                                    {ambu.vehicle_number && <p style={{ margin: '2px 0 0', color: '#ea580c', fontWeight: 600, fontSize: '0.85rem' }}>🚑 {ambu.vehicle_number}</p>}
                                                </div>
                                            </div>
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid #f1f5f9', paddingTop: 16 }}>
                                                <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '4px 10px', borderRadius: 20, background: ambu.availability === 'Available' ? '#dcfce7' : '#fee2e2', color: ambu.availability === 'Available' ? '#15803d' : '#dc2626' }}>
                                                    {ambu.availability}
                                                </span>
                                                {ambu.is_connected ? (
                                                    <button style={{ background: '#f1f5f9', color: '#64748b', border: 'none', padding: '6px 14px', borderRadius: 6, fontWeight: 700, cursor: 'not-allowed' }} disabled>Connected</button>
                                                ) : ambu.connection_status === 'pending' ? (
                                                    <button style={{ background: '#fef3c7', color: '#b45309', border: 'none', padding: '6px 14px', borderRadius: 6, fontWeight: 700, cursor: 'not-allowed' }} disabled>Request Sent</button>
                                                ) : (
                                                    <button style={{ background: '#ea580c', color: '#fff', border: 'none', padding: '6px 14px', borderRadius: 6, fontWeight: 700, cursor: 'pointer' }} onClick={() => sendAmbulanceRequest(ambu._id)} disabled={!!myAmbulance}>
                                                        Request
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                        {!myAmbulance && ambuSearchResults.length === 0 && ambuSearchDistrict && !ambuSearchLoading && (
                            <div style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
                                <Siren size={48} style={{ opacity: 0.3, margin: '0 auto 16px' }} />
                                <p>No ambulance units found matching your search. Try a different place or district.</p>
                            </div>
                        )}
                    </div>
                );

            case 'Pre-book Ambulance':
                const inpStyle = { width: '100%', padding: '10px 14px', border: '1.5px solid #e2e8f0', borderRadius: 10, background: '#f8fafc', fontSize: '0.9rem', outline: 'none', color: '#1e293b' };
                const lblStyle = { display: 'block', fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.05em', color: '#64748b', marginBottom: 6 };
                return (
                    <div className="section-content animate-fade-in">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
                            <div>
                                <h1 style={{ margin: 0, fontSize: '1.6rem', fontWeight: 900, color: '#1e293b' }}>Pre-book Ambulance</h1>
                                <p style={{ margin: '4px 0 0', color: '#64748b' }}>Schedule a non-emergency ambulance trip in advance.</p>
                            </div>
                            <button
                                onClick={() => { setShowPrebookForm(!showPrebookForm); closeMapPicker(); }}
                                style={{ background: showPrebookForm ? '#f1f5f9' : '#ea580c', color: showPrebookForm ? '#64748b' : '#fff', border: 'none', padding: '10px 20px', borderRadius: 10, fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}
                            >
                                {showPrebookForm ? <><X size={16} /> Cancel</> : <><Plus size={16} /> New Booking</>}
                            </button>
                        </div>

                        {/* Info Banner */}
                        <div style={{ background: 'linear-gradient(135deg, #fff7ed, #ffedd5)', border: '1.5px solid #fed7aa', borderRadius: 12, padding: '14px 18px', marginBottom: 24, display: 'flex', alignItems: 'center', gap: 14 }}>
                            <div style={{ background: '#ea580c', borderRadius: '50%', width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                <Siren size={18} color="#fff" />
                            </div>
                            <div>
                                <div style={{ fontWeight: 700, color: '#9a3412', fontSize: '0.9rem' }}>How it works</div>
                                <div style={{ color: '#c2410c', fontSize: '0.82rem', marginTop: 2 }}>
                                    Fill the form below and your request will be sent to <strong>all ambulance drivers in your district</strong>. The first available driver will confirm your booking.
                                </div>
                            </div>
                        </div>

                        {showPrebookForm && (
                            <div className="card shadow-sm border border-orange-200 mb-8" style={{ background: '#fffcf5' }}>
                                <h3 className="border-b" style={{ borderColor: '#fed7aa', paddingBottom: 16, marginBottom: 20, color: '#9a3412', display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <CalendarClock size={20} /> Schedule your trip
                                </h3>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                                    <div>
                                        <label style={lblStyle}>Patient Name *</label>
                                        <input style={inpStyle} name="name" placeholder="Full name" value={prebookForm.name} onChange={handlePrebookInputChange} required />
                                        {realTimeErrors.prebookName && <p style={{ color: 'red', fontSize: '0.7rem', marginTop: 4 }}>{realTimeErrors.prebookName}</p>}
                                    </div>
                                    <div>
                                        <label style={lblStyle}>Contact Number *</label>
                                        <input style={inpStyle} name="contact_number" placeholder="Phone number" value={prebookForm.contact_number} onChange={handlePrebookInputChange} required />
                                        {realTimeErrors.prebookPhone && <p style={{ color: 'red', fontSize: '0.7rem', marginTop: 4 }}>{realTimeErrors.prebookPhone}</p>}
                                    </div>
                                    <div>
                                        <label style={lblStyle}>Pickup Date *</label>
                                        <input style={inpStyle} type="date" name="pickup_date" min={new Date().toISOString().split('T')[0]} value={prebookForm.pickup_date} onChange={handlePrebookInputChange} required />
                                    </div>
                                    <div>
                                        <label style={lblStyle}>Pickup Time *</label>
                                        <input style={inpStyle} type="time" value={prebookForm.pickup_time} onChange={e => setPrebookForm({ ...prebookForm, pickup_time: e.target.value })} required />
                                    </div>
                                    <div style={{ gridColumn: '1 / -1' }}>
                                        <label style={lblStyle}>Pickup Point *</label>
                                        <div style={{ display: 'flex', gap: 10 }}>
                                            <input style={{ ...inpStyle, flex: 1 }} placeholder="Enter pickup address" value={prebookForm.pickup_place} onChange={e => setPrebookForm({ ...prebookForm, pickup_place: e.target.value })} required />
                                            <button type="button" onClick={() => pickingMap === 'pickup' ? closeMapPicker() : openMapPicker('pickup')} style={{ background: pickingMap === 'pickup' ? '#2563eb' : '#eff6ff', color: pickingMap === 'pickup' ? '#fff' : '#2563eb', border: '1.5px solid #bfdbfe', borderRadius: 10, padding: '0 16px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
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
                                            <button type="button" onClick={() => pickingMap === 'drop' ? closeMapPicker() : openMapPicker('drop')} style={{ background: pickingMap === 'drop' ? '#2563eb' : '#eff6ff', color: pickingMap === 'drop' ? '#fff' : '#2563eb', border: '1.5px solid #bfdbfe', borderRadius: 10, padding: '0 16px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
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
                                        <button onClick={submitPrebookForm} disabled={prebookSubmitting} style={{ width: '100%', background: '#ea580c', color: '#fff', border: 'none', padding: '14px', borderRadius: 10, fontWeight: 800, fontSize: '1rem', cursor: prebookSubmitting ? 'not-allowed' : 'pointer' }}>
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
                                        <div key={pb._id} className="card shadow-sm" style={{ borderLeft: `5px solid ${pb.status === 'Confirmed' ? '#16a34a' : pb.status === 'Declined' ? '#ef4444' : '#f59e0b'}` }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16, borderBottom: '1px solid #f1f5f9', paddingBottom: 16 }}>
                                                <div>
                                                    <h4 style={{ margin: 0, fontSize: '1.05rem', color: '#1e293b' }}>
                                                        {pb.status === 'Confirmed' ? `🚑 ${pb.ambulance_name}` : pb.status === 'Pending' ? '⏳ Awaiting ambulance acceptance...' : `❌ ${pb.ambulance_name || 'Declined'}`}
                                                    </h4>
                                                    <span style={{ display: 'inline-block', marginTop: 6, fontSize: '0.75rem', fontWeight: 800, padding: '4px 12px', borderRadius: 20, background: pb.status === 'Confirmed' ? '#dcfce7' : pb.status === 'Declined' ? '#fee2e2' : '#fef3c7', color: pb.status === 'Confirmed' ? '#16a34a' : pb.status === 'Declined' ? '#dc2626' : '#b45309' }}>
                                                        {pb.status}
                                                    </span>
                                                </div>
                                                <div style={{ textAlign: 'right', fontSize: '0.85rem' }}>
                                                    <div style={{ fontWeight: 700, color: '#334155' }}><CalendarClock size={14} style={{ display: 'inline', marginBottom: -2 }} /> {pb.pickup_date}</div>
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
                                                    {pb.status === 'Confirmed' && (
                                                        <button onClick={() => setChatRequestId(pb._id)} style={{ background: '#2563eb', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: 6, fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer', display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                                                            <MessageSquare size={14} /> Chat & Details
                                                        </button>
                                                    )}
                                                    <button onClick={() => handleCancelPrebook(pb._id)} style={{ background: '#f1f5f9', color: '#dc2626', border: '1px solid #fecaca', padding: '8px 16px', borderRadius: 6, fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer', display: 'inline-flex', gap: 6, alignItems: 'center' }}>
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
        }
    };

    const renderDetailsModal = () => {
        if (!selectedItemDetails) return null;
        const d = selectedItemDetails;
        return (
            <div className="modal-overlay" onClick={() => setSelectedItemDetails(null)}>
                <div className="modal-content animate-slide-down" onClick={e => e.stopPropagation()}>
                    <div className="flex-between mb-4 pb-2 border-b">
                        <h2 className="m-0">Record Details</h2>
                        <button className="p-1 hover:bg-gray-100 rounded" onClick={() => setSelectedItemDetails(null)}><X size={20} /></button>
                    </div>
                    <div className="modal-body overflow-y-auto max-h-[70vh]">
                        {d.blood_group && (
                            <div className="detail-item mb-4">
                                <label className="text-xs text-gray-400 block uppercase font-bold">Blood Group</label>
                                <p className="m-0 text-2xl font-bold text-red-600">{d.blood_group}</p>
                            </div>
                        )}
                        <div className="grid-2 gap-4">
                            <div className="detail-item">
                                <label className="text-xs text-gray-400 block uppercase font-bold">{d.requester_name ? 'Patient Name' : 'Full Name'}</label>
                                <p className="m-0 font-semibold">{d.requester_name || d.fullName || d.name || 'N/A'}</p>
                            </div>
                            <div className="detail-item">
                                <label className="text-xs text-gray-400 block uppercase font-bold">Contact</label>
                                <p className="m-0 font-semibold">{d.phone || 'N/A'}</p>
                            </div>
                        </div>
                        <div className="detail-item mt-4">
                            <label className="text-xs text-gray-400 block uppercase font-bold">Location / Hospital</label>
                            <p className="m-0 font-semibold">
                                {d.hospital_name || d.hospital || d.address || (d.place ? `${d.place}, ${d.district}` : d.district) || 'N/A'}
                            </p>
                        </div>
                        {d.units && (
                            <div className="detail-item mt-4">
                                <label className="text-xs text-gray-400 block uppercase font-bold">Units</label>
                                <p className="m-0 font-semibold">{d.units} Units</p>
                            </div>
                        )}
                        {d.urgency && (
                            <div className="detail-item mt-4">
                                <label className="text-xs text-gray-400 block uppercase font-bold">Urgency</label>
                                <span className={`urgency-badge urgency-${d.urgency.toLowerCase()}`}>{d.urgency}</span>
                            </div>
                        )}
                        {d.created_at && (
                            <div className="detail-item mt-4">
                                <label className="text-xs text-gray-400 block uppercase font-bold">Date</label>
                                <p className="m-0 font-semibold">{d.created_at.split('T')[0]}</p>
                            </div>
                        )}
                        {d.status && (
                            <div className="detail-item mt-4">
                                <label className="text-xs text-gray-400 block uppercase font-bold">Current Status</label>
                                <p className={`m-0 font-bold capitalize ${d.status === 'accepted' || d.status === 'success' ? 'text-green-600' : 'text-blue-600'}`}>{d.status}</p>
                            </div>
                        )}
                    </div>
                    <div className="mt-8 flex justify-end">
                        <button className="primary-btn" onClick={() => setSelectedItemDetails(null)}>Close View</button>
                    </div>
                </div>
            </div>
        );
    };

    const renderDashboard = () => (
        <div className="dashboard-container-with-sidebar">
            {renderSidebar()}
            <div className="dashboard-main-content-area">
                <div className="dashboard-content-wrapper">
                    {loading ? (
                        <div className="flex-center h-64">
                            <div className="loader"></div>
                        </div>
                    ) : (
                        <ErrorBoundary key={activeTab}>
                            {renderSection()}
                        </ErrorBoundary>
                    )}
                </div>
            </div>
        </div>
    );

    const showDashboard = location.hash === '#dashboard';

    return (
        <div className={`donor-dashboard-container ${showDashboard ? 'dashboard-mode' : 'landing-mode'}`}>
            <Header />
            {showDashboard ? (
                <>
                    {renderDashboard()}
                    {renderDetailsModal()}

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
                    <DonorServicesSection />
                    <ContentSection />
                    <ContactSection />
                    <Footer />
                </>
            )}
        </div>
    );
};

export default DonorDashboard;










