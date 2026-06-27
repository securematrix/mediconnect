import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useParams } from 'react-router-dom';
import api from '../services/api';
import KERALA_DISTRICTS from '../config/districts';
import '../styles/SignupWizard.css';
import Header from '../components/landing/Header';
import { validatePhone, validateName, sanitizePhone, sanitizeName, PHONE_ERROR_MESSAGE, NAME_ERROR_MESSAGE } from '../utils/validation';

const Signup = () => {
    const { role: paramRole } = useParams();
    const navigate = useNavigate();

    // Mapping params to valid roles according to requirement
    const roleMapping = {
        'donor': 'Donor',
        'receiver': 'Receiver',
        'hospital': 'Hospital',
        'ambulance': 'Ambulance',
        'volunteer': 'Volunteer',
        'elderly': 'Elderly',
        'bloodbank': 'Blood Bank'
    };

    const initialRole = roleMapping[paramRole?.toLowerCase()] || 'Donor';

    // 1. Centralized Form State
    const [step, setStep] = useState(1);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [realTimeErrors, setRealTimeErrors] = useState({});

    const [formData, setFormData] = useState({
        // Common Step 1: Personal & Contact
        full_name: '',
        email: '',
        phone: '',
        password: '',
        confirmPassword: '',

        role: initialRole,

        // Step 2: Role-Specific & Location
        address: '',
        district: '',
        place: '',

        // Role-Specific Fields
        blood_group: '',
        donation_types: [],
        availability_status: true,
        medical_conditions: '',
        patient_name: '',
        emergency_level: 'Low',
        relation: 'Self',
        hospital_name: '',
        registration_number: '',
        hospital_type: 'Private',
        designation: '',
        hospital_contact: '',
        hospital_website: '',
        ambulance_number: '',
        driver_name: '',
        ambulance_service_type: 'Basic',
        ambulance_availability: true,
        previously_worked_hospital: '',
        volunteer_skills: [],
        availability_time: '',
        night_duty: 'No',
        age: '',
        emergency_contact_name: '',
        emergency_contact_number: '',
        chronic_conditions: '',
        bank_name: '',
        registration_id: '',

        // Legal
        terms_agreed: false,
        consent_agreed: false,

        // Files
        profile_picture: null,
        government_id: null,
        hospital_reg_cert: null
    });

    const [previews, setPreviews] = useState({
        profile_picture: null,
        government_id: null,
        hospital_reg_cert: null
    });

    // 2. Sidebar Logic with Gemini-generated visuals logic
    const getSidebarImage = () => {
        const roleImages = {
            Donor: '/assets/signup/donor.png',
            Receiver: '/assets/signup/donor.png',
            Hospital: '/assets/signup/hospital.png',
            Ambulance: '/assets/signup/ambulance.png',
            Volunteer: '/assets/signup/volunteer.png',
            Elderly: '/assets/signup/elderly.png',
            'Blood Bank': '/assets/signup/donor.png',
        };
        return roleImages[formData.role] || '/assets/signup/generic.png';
    };

    useEffect(() => {
        if (paramRole && roleMapping[paramRole.toLowerCase()]) {
            setFormData(prev => ({ ...prev, role: roleMapping[paramRole.toLowerCase()] }));
        }
    }, [paramRole]);

    // 3. Handlers
    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        
        let processedValue = value;
        const newErrors = { ...realTimeErrors };

        if (name === 'full_name' || name === 'driver_name' || name === 'bank_name' || name === 'hospital_name' || name === 'patient_name' || name === 'emergency_contact_name') {
            processedValue = sanitizeName(value);
            if (processedValue.length > 0 && !validateName(processedValue)) {
                newErrors[name] = NAME_ERROR_MESSAGE;
            } else {
                delete newErrors[name];
            }
        } else if (name === 'phone' || name === 'emergency_contact_number') {
            processedValue = sanitizePhone(value);
            if (processedValue.length > 0 && processedValue.length !== 10) {
                newErrors[name] = "Phone number must be exactly 10 digits";
            } else if (processedValue.length === 10) {
                delete newErrors[name];
            } else if (processedValue.length === 0) {
                 delete newErrors[name];
            }
        }

        setRealTimeErrors(newErrors);

        if (type === 'checkbox') {
            if (name === 'terms_agreed' || name === 'consent_agreed') {
                setFormData(prev => ({ ...prev, [name]: checked }));
            } else {
                const currentArray = formData[name] || [];
                const updatedArray = checked
                    ? [...currentArray, value]
                    : currentArray.filter(item => item !== value);
                setFormData(prev => ({ ...prev, [name]: updatedArray }));
            }
        } else {
            setFormData(prev => ({ ...prev, [name]: processedValue }));
        }
    };

    const handleFileChange = (e, field) => {
        const file = e.target.files[0];
        if (file) {
            if (file.size > 2 * 1024 * 1024) {
                setError(`${field.replace('_', ' ')} exceeds 2MB limit.`);
                return;
            }
            if (!['image/jpeg', 'image/png'].includes(file.type)) {
                setError('Invalid file type. Please upload JPG or PNG.');
                return;
            }
            setFormData(prev => ({ ...prev, [field]: file }));
            setPreviews(prev => ({ ...prev, [field]: URL.createObjectURL(file) }));
            setError('');
        }
    };

    const validateStep = () => {
        setError('');
        if (step === 1) {
            if (!formData.full_name || formData.full_name.trim().length < 2) {
                setError('Name should contain only letters and be at least 2 characters.');
                return false;
            }
            
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(formData.email)) {
                setError('Please enter a valid email address.');
                return false;
            }

            if (!formData.phone || formData.phone.length !== 10) {
                setError('Enter a valid 10-digit phone number');
                return false;
            }

            if (formData.role === 'Hospital') {
                if (!formData.designation) {
                    setError('Designation is required for Admin accountability.');
                    return false;
                }
                if (!formData.government_id) {
                    setError('Admin Personal ID Proof is mandatory.');
                    return false;
                }
            }

            if (!formData.password || formData.password.length < 8) {
                setError('Password must be at least 8 characters.');
                return false;
            }
            if (formData.password !== formData.confirmPassword) {
                setError('Passwords do not match.');
                return false;
            }
        }

        if (step === 2) {
            if (!formData.address || !formData.district || !formData.place) {
                setError('Address, District, and Place are required.');
                return false;
            }

            // Role specific validations
            if (formData.role === 'Donor' && !formData.blood_group) {
                setError('Blood group is required.');
                return false;
            }
            if (formData.role === 'Receiver') {
                if (!formData.patient_name || !formData.blood_group) {
                    setError('Patient name and Blood group required.');
                    return false;
                }
                if (!validateName(formData.patient_name)) {
                    setError('Patient ' + NAME_ERROR_MESSAGE.toLowerCase());
                    return false;
                }
            }
            if (formData.role === 'Hospital') {
                if (!formData.hospital_name || !formData.registration_number || !formData.hospital_type || !formData.hospital_contact) {
                    setError('Hospital details and secondary contact are mandatory.');
                    return false;
                }
                if (!formData.hospital_reg_cert) {
                    setError('Hospital Registration Certificate is mandatory.');
                    return false;
                }
            }
            if (formData.role === 'Ambulance') {
                if (!formData.ambulance_number || !formData.driver_name) {
                    setError('Ambulance details are mandatory.');
                    return false;
                }
                if (!validateName(formData.driver_name)) {
                    setError('Driver ' + NAME_ERROR_MESSAGE.toLowerCase());
                    return false;
                }
            }
            if (formData.role === 'Elderly') {
                if (!formData.age || formData.age < 60) {
                    setError('Age must be 60+ for Elderly role.');
                    return false;
                }
                if (!formData.emergency_contact_number || !validatePhone(formData.emergency_contact_number)) {
                    setError('Emergency contact: ' + PHONE_ERROR_MESSAGE.toLowerCase());
                    return false;
                }
            }
            if (formData.role === 'Blood Bank') {
                if (!formData.bank_name || !formData.registration_id) {
                    setError('Blood Bank details are mandatory.');
                    return false;
                }
                if (!validateName(formData.bank_name)) {
                    setError('Bank ' + NAME_ERROR_MESSAGE.toLowerCase());
                    return false;
                }
            }
        }

        if (step === 3) {
            const isHospital = formData.role === 'Hospital';
            if (isHospital && !formData.profile_picture) {
                setError('Hospital Logo is mandatory.');
                return false;
            }
            if (!isHospital && (!formData.profile_picture || !formData.government_id)) {
                setError('Profile Picture and ID Proof are mandatory.');
                return false;
            }
        }

        return true;
    };

    const nextStep = () => {
        if (validateStep()) setStep(prev => prev + 1);
    };
    const prevStep = () => setStep(prev => prev - 1);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.terms_agreed || !formData.consent_agreed) {
            setError('Please agree to terms and data consent to continue.');
            return;
        }

        setLoading(true);
        setError('');

        try {
            const data = new FormData();
            Object.keys(formData).forEach(key => {
                if (key === 'previously_worked_hospital') return; // Do not send to database
                const val = formData[key];
                if (['donation_types', 'emergency_services', 'volunteer_skills'].includes(key)) {
                    data.append(key, JSON.stringify(val));
                } else if (key === 'government_id' && val) {
                    data.append('government_id', val);
                } else if (key === 'profile_picture' && val) {
                    data.append('profile_picture', val);
                } else if (key === 'hospital_reg_cert' && val) {
                    data.append('hospital_reg_cert', val);
                } else if (val !== null && val !== undefined) {
                    data.append(key, val);
                }
            });

            const res = await api.post('/auth/signup', data, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            if (res.success) {
                navigate('/login', { state: { message: 'Registration successful! You can now login.' } });
            } else {
                setError(res.message);
            }
        } catch (err) {
            setError(err.response?.data?.message || 'Server error. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    // 4. Renderers
    const renderStep1 = () => (
        <div className="fade-slide-enter-active">
            <div className="wizard-header">
                <span className="role-badge">Role: {formData.role}</span>
                <h2>Step 1: Admin & Account</h2>
                <p>Provide administrative identity and login credentials.</p>
            </div>
            <div className="form-grid">
                <div className="form-group full-width">
                    <label>{formData.role === 'Hospital' ? "Admin Name" : "Full Name"}</label>
                    <input type="text" name="full_name" value={formData.full_name} onChange={handleChange} className={`wizard-input ${realTimeErrors.full_name ? 'input-error' : ''}`} placeholder="Letters only" />
                    {realTimeErrors.full_name && <p className="real-time-error" style={{ color: 'red', fontSize: '0.75rem', marginTop: '4px' }}>{realTimeErrors.full_name}</p>}
                </div>
                {formData.role === 'Hospital' && (
                    <div className="form-group">
                        <label>Designation</label>
                        <select name="designation" value={formData.designation} onChange={handleChange} className="wizard-input">
                            <option value="">Select Designation</option>
                            <option value="Doctor">Doctor</option>
                            <option value="Staff">Staff</option>
                            <option value="Admin Officer">Admin Officer</option>
                        </select>
                    </div>
                )}
                <div className="form-group">
                    <label>{formData.role === 'Hospital' ? "Hospital Email (Login)" : "Email ID"}</label>
                    <input type="email" name="email" value={formData.email} onChange={handleChange} className="wizard-input" placeholder="example@mail.com" />
                </div>
                <div className="form-group">
                    <label>{formData.role === 'Hospital' ? "Admin Phone" : "Phone Number"}</label>
                    <input type="tel" name="phone" value={formData.phone} onChange={handleChange} className={`wizard-input ${realTimeErrors.phone ? 'input-error' : ''}`} placeholder="Numbers only" />
                </div>

                {formData.role === 'Hospital' && (
                    <div className="form-group full-width">
                        <label>Admin Personal ID Proof (Mandatory)</label>
                        <div className="upload-box compact" onClick={() => document.getElementById('admin_id').click()}>
                            {previews.government_id ? <p>✅ ID Uploaded</p> : <p>Click to upload Admin ID Proof 🆔</p>}
                            <input id="admin_id" type="file" hidden onChange={(e) => handleFileChange(e, 'government_id')} accept="image/*" />
                        </div>
                    </div>
                )}

                <div className="form-group">
                    <label>Password</label>
                    <div className="input-wrapper">
                        <input type={showPassword ? "text" : "password"} name="password" value={formData.password} onChange={handleChange} className="wizard-input" />
                        <button type="button" className="password-toggle" onMouseDown={() => setShowPassword(true)} onMouseUp={() => setShowPassword(false)} onMouseLeave={() => setShowPassword(false)}>
                            {showPassword ? "👁️" : "🤫"}
                        </button>
                    </div>
                </div>
                <div className="form-group">
                    <label>Confirm Password</label>
                    <input type="password" name="confirmPassword" value={formData.confirmPassword} onChange={handleChange} className="wizard-input" />
                </div>
            </div>
        </div>
    );

    const renderRoleSpecific = () => {
        switch (formData.role) {
            case 'Donor':
                return (
                    <>
                        <div className="form-group">
                            <label>Blood Group</label>
                            <select name="blood_group" value={formData.blood_group} onChange={handleChange} className="wizard-input">
                                <option value="">Select</option>
                                {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map(g => <option key={g} value={g}>{g}</option>)}
                            </select>
                        </div>
                        <div className="form-group">
                            <label>Donation Type</label>
                            <div className="checkbox-group">
                                <label className="checkbox-item"><input type="checkbox" name="donation_types" value="Blood" onChange={handleChange} /> Blood</label>
                                <label className="checkbox-item"><input type="checkbox" name="donation_types" value="Organ" onChange={handleChange} /> Organ</label>
                            </div>
                        </div>
                    </>
                );
            case 'Receiver':
                return (
                    <>
                        <div className="form-group">
                            <label>Patient Name</label>
                            <input type="text" name="patient_name" value={formData.patient_name} onChange={handleChange} className={`wizard-input ${realTimeErrors.patient_name ? 'input-error' : ''}`} />
                            {realTimeErrors.patient_name && <p className="real-time-error" style={{ color: 'red', fontSize: '0.75rem', marginTop: '4px' }}>{realTimeErrors.patient_name}</p>}
                        </div>
                        <div className="form-group">
                            <label>Blood Group Needed</label>
                            <select name="blood_group" value={formData.blood_group} onChange={handleChange} className="wizard-input">
                                <option value="">Select</option>
                                {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map(g => <option key={g} value={g}>{g}</option>)}
                            </select>
                        </div>
                        <div className="form-group">
                            <label>Emergency Level</label>
                            <select name="emergency_level" value={formData.emergency_level} onChange={handleChange} className="wizard-input">
                                <option value="Low">Low</option>
                                <option value="Medium">Medium</option>
                                <option value="Critical">Critical</option>
                            </select>
                        </div>
                    </>
                );
            case 'Hospital':
                return (
                    <>
                        <div className="form-group full-width">
                            <label>Hospital Name</label>
                            <input type="text" name="hospital_name" value={formData.hospital_name} onChange={handleChange} className={`wizard-input ${realTimeErrors.hospital_name ? 'input-error' : ''}`} />
                        </div>
                        <div className="form-group">
                            <label>Hospital Type</label>
                            <select name="hospital_type" value={formData.hospital_type} onChange={handleChange} className="wizard-input">
                                <option value="Private">Private</option>
                                <option value="Government">Government</option>
                                <option value="Clinic">Clinic</option>
                            </select>
                        </div>
                        <div className="form-group">
                            <label>Registration Number</label>
                            <input type="text" name="registration_number" value={formData.registration_number} onChange={handleChange} className="wizard-input" />
                        </div>
                        <div className="form-group">
                            <label>Landline / Primary Contact</label>
                            <input type="tel" name="hospital_contact" value={formData.hospital_contact} onChange={handleChange} className="wizard-input" placeholder="04xx-xxxxxx" />
                        </div>
                        <div className="form-group">
                            <label>Hospital Website (Optional)</label>
                            <input type="url" name="hospital_website" value={formData.hospital_website} onChange={handleChange} className="wizard-input" placeholder="https://..." />
                        </div>
                        <div className="form-group full-width">
                            <label>Hospital Registration Certificate (Upload Document)</label>
                            <div className="upload-box compact" onClick={() => document.getElementById('reg_cert').click()}>
                                {previews.hospital_reg_cert ? <p>✅ Certificate Uploaded</p> : <p>Click to upload Registration Certificate 📄</p>}
                                <input id="reg_cert" type="file" hidden onChange={(e) => handleFileChange(e, 'hospital_reg_cert')} accept="image/*" />
                            </div>
                        </div>
                    </>
                );
            case 'Ambulance':
                return (
                    <>
                        <div className="form-group">
                            <label>Ambulance Number</label>
                            <input type="text" name="ambulance_number" value={formData.ambulance_number} onChange={handleChange} className="wizard-input" />
                        </div>
                        <div className="form-group">
                            <label>Driver Name</label>
                            <input type="text" name="driver_name" value={formData.driver_name} onChange={handleChange} className={`wizard-input ${realTimeErrors.driver_name ? 'input-error' : ''}`} />
                            {realTimeErrors.driver_name && <p className="real-time-error" style={{ color: 'red', fontSize: '0.75rem', marginTop: '4px' }}>{realTimeErrors.driver_name}</p>}
                        </div>
                        <div className="form-group full-width">
                            <label>Previously Worked Hospital</label>
                            <input type="text" name="previously_worked_hospital" value={formData.previously_worked_hospital} onChange={handleChange} className="wizard-input" placeholder="" />
                        </div>
                    </>
                );
            case 'Elderly':
                return (
                    <>
                        <div className="form-group">
                            <label>Age</label>
                            <input type="number" name="age" value={formData.age} onChange={handleChange} className="wizard-input" />
                        </div>
                        <div className="form-group">
                            <label>Emergency Contact No</label>
                            <input type="tel" name="emergency_contact_number" value={formData.emergency_contact_number} onChange={handleChange} className={`wizard-input ${realTimeErrors.emergency_contact_number ? 'input-error' : ''}`} />
                            {realTimeErrors.emergency_contact_number && <p className="real-time-error" style={{ color: 'red', fontSize: '0.75rem', marginTop: '4px' }}>{realTimeErrors.emergency_contact_number}</p>}
                        </div>
                    </>
                );
            case 'Blood Bank':
                return (
                    <>
                        <div className="form-group">
                            <label>Bank Name</label>
                            <input type="text" name="bank_name" value={formData.bank_name} onChange={handleChange} className={`wizard-input ${realTimeErrors.bank_name ? 'input-error' : ''}`} />
                            {realTimeErrors.bank_name && <p className="real-time-error" style={{ color: 'red', fontSize: '0.75rem', marginTop: '4px' }}>{realTimeErrors.bank_name}</p>}
                        </div>
                        <div className="form-group">
                            <label>Registration ID</label>
                            <input type="text" name="registration_id" value={formData.registration_id} onChange={handleChange} className="wizard-input" />
                        </div>
                    </>
                );
            default: return null;
        }
    }

    const renderStep2 = () => (
        <div className="fade-slide-enter-active">
            <div className="wizard-header">
                <h2>Step 2: Role & Location</h2>
                <p>Fill in your specific role details and location.</p>
            </div>
            <div className="form-grid">
                <div className="form-group full-width">
                    <label>Complete Address</label>
                    <textarea name="address" value={formData.address} onChange={handleChange} className="wizard-input" rows="2" placeholder="House, Street, Locality"></textarea>
                </div>
                <div className="form-group">
                    <label>District</label>
                    <select name="district" value={formData.district} onChange={handleChange} className="wizard-input">
                        <option value="">Select District</option>
                        {KERALA_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                </div>
                <div className="form-group">
                    <label>Place / City</label>
                    <input type="text" name="place" value={formData.place} onChange={handleChange} className="wizard-input" />
                </div>
                {renderRoleSpecific()}
            </div>
        </div>
    );

    const renderStep3 = () => {
        const isHospital = formData.role === 'Hospital';
        return (
            <div className="fade-slide-enter-active">
                <div className="wizard-header">
                    <h2>Step 3: {isHospital ? "Hospital Branding" : "Identity & Security"}</h2>
                    <p>{isHospital ? "Upload your hospital logo for institutional recognition." : "Upload mandatory verification documents."}</p>
                </div>
                <div className="upload-container" style={{ display: 'flex', gap: '30px', justifyContent: 'center' }}>
                    <div className="upload-section">
                        <label>{isHospital ? "Hospital Logo (Mandatory)" : "Profile Photo (Mandatory)"}</label>
                        <div className="upload-box" onClick={() => document.getElementById('pic').click()}>
                            {previews.profile_picture ? <img src={previews.profile_picture} className={`upload-preview ${!isHospital ? 'circular' : ''}`} alt="Profile" /> : <p>Click to upload {isHospital ? "🏥" : "👤"}</p>}
                            <input id="pic" type="file" hidden onChange={(e) => handleFileChange(e, 'profile_picture')} accept="image/*" />
                        </div>
                    </div>
                    {!isHospital && (
                        <div className="upload-section">
                            <label>ID Proof Photo (Mandatory)</label>
                            <div className="upload-box" onClick={() => document.getElementById('idproof').click()}>
                                {previews.government_id ? <img src={previews.government_id} className="upload-preview" alt="ID Proof" /> : <p>Click to upload 🆔</p>}
                                <input id="idproof" type="file" hidden onChange={(e) => handleFileChange(e, 'government_id')} accept="image/*" />
                            </div>
                        </div>
                    )}
                </div>
            </div>
        );
    };

    const renderStep4 = () => (
        <div className="fade-slide-enter-active">
            <div className="wizard-header">
                <h2>Step 4: Review & Consent</h2>
                <p>Double check your information.</p>
            </div>
            <div className="review-section">
                <div className="review-grid">
                    <div className="review-item"><label>Name:</label> {formData.full_name}</div>
                    <div className="review-item"><label>Role:</label> {formData.role}</div>
                    <div className="review-item"><label>Email:</label> {formData.email}</div>
                    <div className="review-item"><label>District:</label> {formData.district}</div>
                </div>
            </div>
            <div className="checkbox-group" style={{ marginTop: '20px', background: 'transparent', border: 'none' }}>
                <label className="checkbox-item">
                    <input type="checkbox" name="terms_agreed" checked={formData.terms_agreed} onChange={handleChange} />
                    I agree to the Terms & Conditions.
                </label>
                <label className="checkbox-item">
                    <input type="checkbox" name="consent_agreed" checked={formData.consent_agreed} onChange={handleChange} />
                    I consent to emergency data usage as per MediConnect policy.
                </label>
            </div>
        </div>
    );

    return (
        <div className="signup-wizard-page">
            <Header />
            <div className="wizard-container">
                <div className="wizard-sidebar" style={{ backgroundImage: `url(${getSidebarImage()})` }}>
                    <div className="sidebar-overlay"></div>
                    <div className="wizard-sidebar-content">
                        <div className="wizard-logo" style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                            <img src="/assets/logo.png" alt="MediConnect" style={{ height: '45px' }} />
                            <span>MediConnect</span>
                        </div>
                        <div className="wizard-steps">
                            {['Account', 'Details', 'Identity', 'Review'].map((label, i) => (
                                <div key={i} className={`wizard-step-item ${step === (i + 1) ? 'active' : ''} ${step > (i + 1) ? 'completed' : ''}`}>
                                    <div className="step-number">{step > (i + 1) ? '✓' : (i + 1)}</div>
                                    <div className="step-label">{label}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="wizard-form-container">
                    <form className="wizard-form-content" onSubmit={handleSubmit}>
                        {error && <div className="error-message">{error}</div>}
                        {step === 1 && renderStep1()}
                        {step === 2 && renderStep2()}
                        {step === 3 && renderStep3()}
                        {step === 4 && renderStep4()}

                        <div className="wizard-nav">
                            {step > 1 && <button type="button" className="wizard-btn btn-back" onClick={prevStep}>Back</button>}
                            {step < 4 ?
                                <button type="button" className="wizard-btn btn-next" style={{ marginLeft: 'auto' }} onClick={nextStep}>Next</button> :
                                <button type="submit" className="wizard-btn btn-next" style={{ marginLeft: 'auto' }} disabled={loading}>
                                    {loading ? 'Submitting...' : 'Complete Signup'}
                                </button>
                            }
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default Signup;
