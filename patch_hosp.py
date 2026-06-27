import re
import os

hospital_file = r"c:\Mediconnect\frontend\src\pages\dashboards\HospitalDashboard.jsx"
donor_file = r"c:\Mediconnect\frontend\src\pages\dashboards\DonorDashboard.jsx"

with open(donor_file, 'r', encoding='utf-8') as f:
    donor_content = f.read()

# Extract 'Donate Organ' case
organ_case_match = re.search(r"(case 'Donate Organ':.*?)case 'Emergency Requests':", donor_content, flags=re.DOTALL)
if not organ_case_match:
    print("Failed to find Organ case")
    exit(1)

organ_case_str = organ_case_match.group(1).strip()
# Remove "case 'Donate Organ':" and replace to use organFormData
organ_render_content = re.sub(r"^case 'Donate Organ':", "", organ_case_str)
organ_render_content = organ_render_content.replace('formData', 'organFormData')
organ_render_content = organ_render_content.replace('setFormData', 'setOrganFormData')
organ_render_content = organ_render_content.replace('handleInputChange', 'handleOrganInputChange')

organ_bank_template = r"""
    // ── ORGAN BANK ─────────────────────────────────────────────────────────────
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
        setOrganFormData(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : (type === 'file' ? files[0] : value)
        }));
    };

    const handleOrganWizardNext = () => {
        if (wizardStep === 1) {
            if (!organFormData.fullName || !organFormData.phone || !organFormData.bloodGroup || !organFormData.age || !organFormData.weight || !organFormData.district || !organFormData.place) {
                alert("Please fill all mandatory fields.");
                return;
            }
            if (organFormData.organs.length === 0) {
                alert("Please select at least one organ.");
                return;
            }
            if (!organFormData.emergencyContactName || !organFormData.emergencyContactPhone) {
                alert("Emergency contact is required.");
                return;
            }
            if (!organFormData.lat || !organFormData.lng) {
                alert("Please pin location on the map.");
                return;
            }
        }
        if (wizardStep === 2) {
            if (organFormData.hasHealthIssues && !organFormData.healthIssueDetails) {
                alert("Please provide details about health issues.");
                return;
            }
            if (!organFormData.vitalsConfirmed) {
                alert("Please confirm vitals.");
                return;
            }
        }
        setWizardStep(prev => prev + 1);
    };

    const handleOrganWizardSubmit = async () => {
        if (!organFormData.consent) {
            alert("Consent is required to submit.");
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
                alert("Organ pledged successfully!");
                setShowOrganWizard(false);
                setWizardStep(1);
                setOrganFormData({
                    donationType: 'Organ', fullName: '', phone: '', address: '', district: '', place: '', bloodGroup: '',
                    age: '', weight: '', idProof: null, organs: [], emergencyContactName: '', emergencyContactPhone: '',
                    emergencyContactRelation: '', hasHealthIssues: false, healthIssueDetails: '', vitalsConfirmed: false, consent: false, lat: '', lng: ''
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
            return (
                <div className="section-content animate-fade-in">
                    <button className="secondary-btn mb-4" onClick={() => setShowOrganWizard(false)}>← Back to Organ Bank</button>
                    {{organ_render_content}}
                </div>
            );
        }

        return (
            <div className="hosp-fade-in">
                <div className="hosp-section-header">
                    <h2 className="hosp-section-title"><Heart size={20} style={{ color: '#ec4899' }} /> Organ Bank</h2>
                    <button className="hosp-btn-primary" style={{ maxWidth: 160 }} onClick={() => setShowOrganWizard(true)}>
                        <Plus size={16} style={{ display: 'inline', marginRight: 6 }} />Add Organ
                    </button>
                </div>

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
            </div>
        );
    };
"""

organ_bank_template = organ_bank_template.replace('{{organ_render_content}}', organ_render_content)
organ_bank_template = organ_bank_template.replace('handleWizardNext', 'handleOrganWizardNext')
organ_bank_template = organ_bank_template.replace('handleWizardSubmit', 'handleOrganWizardSubmit')

with open(hospital_file, 'r', encoding='utf-8') as f:
    hosp_content = f.read()

# 1. Imports
hosp_content = hosp_content.replace("import {\n    AreaChart", "import { CheckCircle2, Info, Heart } from 'lucide-react';\nimport {\n    AreaChart")

# 2. Kerala Districts Constant
kerala_districts = """
const KERALA_DISTRICTS = [
    "Alappuzha", "Ernakulam", "Idukki", "Kannur", "Kasaragod", "Kollam",
    "Kottayam", "Kozhikode", "Malappuram", "Palakkad", "Pathanamthitta",
    "Thiruvananthapuram", "Thrissur", "Wayanad"
];
"""
hosp_content = hosp_content.replace("// ─── ADD BLOOD STOCK MODAL", kerala_districts + "\n// ─── ADD BLOOD STOCK MODAL")

# 3. State & Map UseEffect
states_str = """
    // Organ Bank States
    const [organsList, setOrgansList] = useState([]);
    const [showOrganWizard, setShowOrganWizard] = useState(false);
    const [showEligibilityInfo, setShowEligibilityInfo] = useState(false);
    const [wizardStep, setWizardStep] = useState(1);
    const [organFormData, setOrganFormData] = useState({
        donationType: 'Organ', fullName: '', phone: '', address: '', district: '', place: '', bloodGroup: '',
        age: '', weight: '', idProof: null, organs: [], emergencyContactName: '', emergencyContactPhone: '',
        emergencyContactRelation: '', hasHealthIssues: false, healthIssueDetails: '', vitalsConfirmed: false, consent: false, lat: '', lng: ''
    });

    useEffect(() => {
        if (activeSection === 'Organ Bank' && showOrganWizard && wizardStep === 1) {
            const initMap = () => {
                if (!window.L) return;
                const mapContainer = document.getElementById('map-selector');
                if (!mapContainer) return;
                if (mapContainer._leaflet_id) return;

                const map = window.L.map('map-selector').setView([10.8505, 76.2711], 7);
                window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);

                let marker;
                map.on('click', (e) => {
                    if (marker) map.removeLayer(marker);
                    marker = window.L.marker(e.latlng).addTo(map);
                    setOrganFormData(prev => ({ ...prev, lat: e.latlng.lat, lng: e.latlng.lng }));
                });
            };
            setTimeout(initMap, 500);
        }
    }, [activeSection, showOrganWizard, wizardStep]);
"""
if "const [organsList, setOrgansList] = useState([]);" not in hosp_content:
    hosp_content = hosp_content.replace("const [notifications, setNotifications] = useState([]);", "const [notifications, setNotifications] = useState([]);\n" + states_str)

# 4. fetchAll
fetch_pre = "const [bloodRes, equipRes, reqRes, emRes, ambRes, histRes, usersRes, notifRes] = await Promise.all(["
fetch_post = "const [bloodRes, equipRes, reqRes, emRes, ambRes, histRes, usersRes, notifRes, organsRes] = await Promise.all(["
hosp_content = hosp_content.replace(fetch_pre, fetch_post)

hosp_content = hosp_content.replace("api.get('/hospital/notifications'),\n            ]);", "api.get('/hospital/notifications'),\n                api.get('/hospital/inventory/organs')\n            ]);")

hosp_content = hosp_content.replace("if (notifRes.success) setNotifications(notifRes.data);", "if (notifRes.success) setNotifications(notifRes.data);\n            if (organsRes && organsRes.success) setOrgansList(organsRes.data);")

# 5. NavItems
hosp_content = hosp_content.replace("{ id: 'Blood Bank', icon: Droplets, label: 'Blood Bank' },", "{ id: 'Blood Bank', icon: Droplets, label: 'Blood Bank' },\n        { id: 'Organ Bank', icon: Heart, label: 'Organ Bank' },")

# 6. Render Section Insertion
if "renderOrganBank" not in hosp_content:
    hosp_content = hosp_content.replace("// ── SECTION ROUTER", organ_bank_template + "\n    // ── SECTION ROUTER")

# 7. Router
hosp_content = hosp_content.replace("case 'Equipment': return renderEquipment();", "case 'Equipment': return renderEquipment();\n            case 'Organ Bank': return renderOrganBank();")

with open(hospital_file, 'w', encoding='utf-8') as f:
    f.write(hosp_content)

print("Modifications successfully applied.")
