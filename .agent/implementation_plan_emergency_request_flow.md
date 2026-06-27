# 📋 Emergency Blood Request Flow - Implementation Plan

## 🔍 Current Architecture Analysis

### Backend (Python/Flask)
- **Framework**: Flask with Blueprint architecture
- **Database**: MongoDB (via PyMongo)
- **Collections Identified**:
  - `users` - Main user accounts
  - `donors` - Donor profiles (linked via user_id)
  - `receivers` - Receiver profiles (linked via user_id)
  - `donor_sub_profiles` - Family member/added donor profiles
  - `blood_requests` - Blood request records
  - `donation_history` - Completed donations
  - `emergency_requests` - SOS/Critical requests

### Frontend (React)
- **Framework**: React with functional components
- **State Management**: useState, useEffect hooks
- **API Layer**: Axios with JWT interceptors
- **Routing**: React Router
- **UI**: Custom CSS with Lucide icons

### Existing Features
✅ Donor can submit donation forms (self or sub-profiles)
✅ Receiver can create blood requests with urgency levels
✅ District-based filtering exists
✅ Sub-profiles stored in `donor_sub_profiles` collection
✅ Blood requests have status field
✅ Admin panel has user activity tracking

---

## 🎯 Implementation Strategy

### Phase 1: Database Schema & Backend APIs
### Phase 2: Donor Dashboard - Emergency Requests View
### Phase 3: Receiver Dashboard - Accepted Requests View
### Phase 4: Admin Panel Integration
### Phase 5: Testing & Refinement

---

## 📊 Database Schema Design

### 1. **New Collection: `donation_matches`**
```javascript
{
  _id: ObjectId,
  request_id: ObjectId,              // Reference to blood_requests
  receiver_id: ObjectId,             // User who created request
  donor_profile_id: ObjectId,        // Selected donor (main or sub-profile)
  donor_user_id: ObjectId,           // Account owner who accepted
  status: String,                    // "Accepted", "Completed", "Cancelled"
  district: String,                  // For indexing
  blood_group: String,               // For tracking
  created_at: DateTime,              // When accepted
  completed_at: DateTime,            // When marked complete
  notes: String                      // Optional notes
}
```

**Indexes**:
- `request_id` (for quick lookup)
- `donor_user_id` (for donor history)
- `receiver_id` (for receiver view)
- `status` (for filtering)
- `district` (for location-based queries)

### 2. **Update `blood_requests` Collection**
Add/ensure fields:
```javascript
{
  // ... existing fields ...
  status: String,                    // "Pending", "Accepted", "Completed", "Cancelled"
  urgency: String,                   // "Critical", "Normal"
  district: String,                  // MUST exist for matching
  accepted_by: ObjectId,             // donation_match reference
  accepted_at: DateTime
}
```

### 3. **Update `donation_history` Collection**
Add fields for completed matches:
```javascript
{
  // ... existing fields ...
  match_id: ObjectId,                // Reference to donation_matches
  receiver_name: String,
  receiver_phone: String,
  hospital: String,
  request_type: String               // "Emergency" or "Normal"
}
```

---

## 🔧 Backend Implementation

### **File: `backend/routes/donor.py`**

#### **1. New Endpoint: GET `/api/donor/emergency-requests`**
```python
@donor_bp.route('/emergency-requests', methods=['GET'])
@auth_required
@roles_allowed('Donor')
def get_emergency_requests(current_user):
    """
    Fetch all emergency blood requests in same district.
    Apply universal blood group compatibility logic.
    """
    db = get_db()
    
    # Get donor's district
    donor = db.donors.find_one({"user_id": current_user['_id']})
    if not donor or not donor.get('district'):
        return jsonify({"success": False, "message": "Donor profile incomplete"}), 400
    
    donor_district = donor.get('district')
    donor_blood_group = donor.get('blood_group')
    
    # Fetch pending requests in same district
    query = {
        "status": "Pending",
        "district": donor_district
    }
    
    requests = list(db.blood_requests.find(query).sort("created_at", -1))
    
    # Enrich with receiver details and compatibility
    enriched_requests = []
    for req in requests:
        receiver = db.users.find_one({"_id": req['user_id']})
        
        # Check blood compatibility
        is_compatible = check_blood_compatibility(
            donor_blood_group, 
            req.get('blood_group')
        )
        
        enriched_requests.append({
            "_id": str(req['_id']),
            "receiver_name": receiver.get('full_name') if receiver else "Unknown",
            "blood_group": req.get('blood_group'),
            "urgency": req.get('urgency', 'Normal'),
            "hospital": req.get('hospital'),
            "district": req.get('district'),
            "place": req.get('place'),
            "units": req.get('units'),
            "created_at": req['created_at'].isoformat(),
            "status": req.get('status'),
            "is_compatible": is_compatible,
            "notes": req.get('notes')
        })
    
    return jsonify({"success": True, "data": enriched_requests}), 200
```

#### **2. New Endpoint: POST `/api/donor/accept-request`**
```python
@donor_bp.route('/accept-request', methods=['POST'])
@auth_required
@roles_allowed('Donor')
def accept_emergency_request(current_user):
    """
    Accept a blood request with selected donor profile.
    """
    db = get_db()
    data = request.get_json()
    
    request_id = data.get('request_id')
    selected_donor_id = data.get('donor_profile_id')  # Can be main or sub-profile
    
    if not request_id or not selected_donor_id:
        return jsonify({"success": False, "message": "Missing required fields"}), 400
    
    # Validate request exists and is pending
    blood_req = db.blood_requests.find_one({
        "_id": ObjectId(request_id),
        "status": "Pending"
    })
    
    if not blood_req:
        return jsonify({"success": False, "message": "Request not found or already accepted"}), 404
    
    # Determine if it's main profile or sub-profile
    if selected_donor_id == "main":
        donor_profile = db.donors.find_one({"user_id": current_user['_id']})
        donor_profile_id = donor_profile['_id'] if donor_profile else None
    else:
        # Sub-profile
        sub_profile = db.donor_sub_profiles.find_one({
            "_id": ObjectId(selected_donor_id),
            "user_id": current_user['_id']
        })
        donor_profile_id = sub_profile['_id'] if sub_profile else None
    
    if not donor_profile_id:
        return jsonify({"success": False, "message": "Invalid donor profile"}), 400
    
    # Create donation match
    match_entry = {
        "request_id": ObjectId(request_id),
        "receiver_id": blood_req['user_id'],
        "donor_profile_id": donor_profile_id,
        "donor_user_id": current_user['_id'],
        "status": "Accepted",
        "district": blood_req.get('district'),
        "blood_group": blood_req.get('blood_group'),
        "created_at": datetime.utcnow(),
        "completed_at": None
    }
    
    match_result = db.donation_matches.insert_one(match_entry)
    
    # Update blood request status
    db.blood_requests.update_one(
        {"_id": ObjectId(request_id)},
        {"$set": {
            "status": "Accepted",
            "accepted_by": match_result.inserted_id,
            "accepted_at": datetime.utcnow()
        }}
    )
    
    log_event("DONATION_ACCEPTED", str(current_user['_id']), 
              f"Accepted blood request {request_id}")
    
    return jsonify({
        "success": True, 
        "message": "Request accepted successfully!",
        "match_id": str(match_result.inserted_id)
    }), 201
```

#### **3. New Endpoint: GET `/api/donor/sub-profiles`**
```python
@donor_bp.route('/sub-profiles', methods=['GET'])
@auth_required
@roles_allowed('Donor')
def get_donor_sub_profiles(current_user):
    """
    Fetch all sub-profiles (added donors) for current user.
    """
    db = get_db()
    
    # Get main profile
    main_donor = db.donors.find_one({"user_id": current_user['_id']})
    
    # Get sub-profiles
    sub_profiles = list(db.donor_sub_profiles.find({
        "user_id": current_user['_id']
    }))
    
    profiles = []
    
    # Add main profile
    if main_donor:
        profiles.append({
            "id": "main",
            "name": current_user.get('full_name'),
            "blood_group": main_donor.get('blood_group'),
            "age": main_donor.get('age'),
            "type": "main"
        })
    
    # Add sub-profiles
    for sub in sub_profiles:
        profiles.append({
            "id": str(sub['_id']),
            "name": sub.get('full_name'),
            "blood_group": sub.get('blood_group'),
            "age": sub.get('age'),
            "type": "sub"
        })
    
    return jsonify({"success": True, "data": profiles}), 200
```

#### **4. Blood Compatibility Helper Function**
```python
def check_blood_compatibility(donor_bg, receiver_bg):
    """
    Universal blood donation compatibility chart.
    Returns True if donor can donate to receiver.
    """
    if not donor_bg or not receiver_bg:
        return False
    
    compatibility_map = {
        "O-": ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
        "O+": ["O+", "A+", "B+", "AB+"],
        "A-": ["A-", "A+", "AB-", "AB+"],
        "A+": ["A+", "AB+"],
        "B-": ["B-", "B+", "AB-", "AB+"],
        "B+": ["B+", "AB+"],
        "AB-": ["AB-", "AB+"],
        "AB+": ["AB+"]
    }
    
    return receiver_bg in compatibility_map.get(donor_bg, [])
```

---

### **File: `backend/routes/receiver.py`**

#### **1. New Endpoint: GET `/api/receiver/accepted-requests`**
```python
@receiver_bp.route('/accepted-requests', methods=['GET'])
@auth_required
@roles_allowed('Receiver')
def get_accepted_requests(current_user):
    """
    Fetch all requests that have been accepted by donors.
    Include full donor profile details.
    """
    db = get_db()
    
    # Find all matches for this receiver
    matches = list(db.donation_matches.find({
        "receiver_id": current_user['_id']
    }).sort("created_at", -1))
    
    enriched_matches = []
    for match in matches:
        # Get request details
        request = db.blood_requests.find_one({"_id": match['request_id']})
        
        # Get donor user details
        donor_user = db.users.find_one({"_id": match['donor_user_id']})
        
        # Get donor profile (main or sub)
        donor_profile = db.donors.find_one({"_id": match['donor_profile_id']})
        if not donor_profile:
            donor_profile = db.donor_sub_profiles.find_one({"_id": match['donor_profile_id']})
        
        if donor_profile and donor_user:
            enriched_matches.append({
                "match_id": str(match['_id']),
                "request_id": str(match['request_id']),
                "status": match.get('status'),
                "blood_group": match.get('blood_group'),
                "created_at": match['created_at'].isoformat(),
                "completed_at": match['completed_at'].isoformat() if match.get('completed_at') else None,
                "donor": {
                    "name": donor_profile.get('full_name'),
                    "phone": donor_user.get('phone'),
                    "blood_group": donor_profile.get('blood_group'),
                    "age": donor_profile.get('age'),
                    "district": donor_profile.get('district'),
                    "place": donor_profile.get('place'),
                    "address": donor_user.get('address'),
                    "profile_photo": donor_user.get('profile_photo_path'),
                    "id_proof": donor_profile.get('id_proof_path'),
                    "health_issues": donor_profile.get('health_issue_details')
                },
                "request_details": {
                    "hospital": request.get('hospital') if request else None,
                    "urgency": request.get('urgency') if request else None,
                    "units": request.get('units') if request else None
                }
            })
    
    return jsonify({"success": True, "data": enriched_matches}), 200
```

#### **2. New Endpoint: PUT `/api/receiver/update-donation-status`**
```python
@receiver_bp.route('/update-donation-status', methods=['PUT'])
@auth_required
@roles_allowed('Receiver')
def update_donation_status(current_user):
    """
    Mark donation as completed or cancelled.
    """
    db = get_db()
    data = request.get_json()
    
    match_id = data.get('match_id')
    new_status = data.get('status')  # "Completed" or "Cancelled"
    
    if not match_id or new_status not in ["Completed", "Cancelled"]:
        return jsonify({"success": False, "message": "Invalid parameters"}), 400
    
    # Verify ownership
    match = db.donation_matches.find_one({
        "_id": ObjectId(match_id),
        "receiver_id": current_user['_id']
    })
    
    if not match:
        return jsonify({"success": False, "message": "Match not found"}), 404
    
    # Update match status
    update_data = {
        "status": new_status,
        "updated_at": datetime.utcnow()
    }
    
    if new_status == "Completed":
        update_data["completed_at"] = datetime.utcnow()
    
    db.donation_matches.update_one(
        {"_id": ObjectId(match_id)},
        {"$set": update_data}
    )
    
    # Update blood request status
    db.blood_requests.update_one(
        {"_id": match['request_id']},
        {"$set": {"status": new_status}}
    )
    
    # If completed, add to donation history
    if new_status == "Completed":
        request_doc = db.blood_requests.find_one({"_id": match['request_id']})
        donor_user = db.users.find_one({"_id": match['donor_user_id']})
        
        history_entry = {
            "match_id": ObjectId(match_id),
            "donor_id": match['donor_user_id'],
            "receiver_id": current_user['_id'],
            "blood_group": match.get('blood_group'),
            "district": match.get('district'),
            "hospital": request_doc.get('hospital') if request_doc else None,
            "status": "Completed",
            "date": datetime.utcnow(),
            "donor_name": donor_user.get('full_name') if donor_user else "Unknown",
            "receiver_name": current_user.get('full_name')
        }
        
        db.donation_history.insert_one(history_entry)
        
        log_event("DONATION_COMPLETED", str(current_user['_id']), 
                  f"Completed donation match {match_id}")
    
    return jsonify({"success": True, "message": f"Status updated to {new_status}"}), 200
```

---

### **File: `backend/routes/admin.py`**

#### **New Endpoint: GET `/api/admin/donation-matches`**
```python
@admin_bp.route('/donation-matches', methods=['GET'])
@auth_required
@roles_allowed('Admin')
def get_donation_matches(current_user):
    """
    Fetch all donation matches for admin monitoring.
    """
    db = get_db()
    
    status_filter = request.args.get('status')
    query = {}
    if status_filter:
        query['status'] = status_filter
    
    matches = list(db.donation_matches.find(query).sort("created_at", -1).limit(100))
    
    enriched = []
    for m in matches:
        donor = db.users.find_one({"_id": m['donor_user_id']})
        receiver = db.users.find_one({"_id": m['receiver_id']})
        
        enriched.append({
            "_id": str(m['_id']),
            "donor_name": donor.get('full_name') if donor else "Unknown",
            "receiver_name": receiver.get('full_name') if receiver else "Unknown",
            "blood_group": m.get('blood_group'),
            "district": m.get('district'),
            "status": m.get('status'),
            "created_at": m['created_at'].isoformat(),
            "completed_at": m['completed_at'].isoformat() if m.get('completed_at') else None
        })
    
    return jsonify({"success": True, "data": enriched}), 200
```

---

### **File: `backend/database.py`**

#### **Add Index for New Collection**
```python
# In _create_indexes method, add:
self.db.donation_matches.create_index("status")
self.db.donation_matches.create_index("district")
self.db.donation_matches.create_index("donor_user_id")
self.db.donation_matches.create_index("receiver_id")
```

---

## 🎨 Frontend Implementation

### **File: `frontend/src/pages/dashboards/DonorDashboard.jsx`**

#### **1. Add State for Emergency Requests**
```javascript
const [emergencyRequests, setEmergencyRequests] = useState([]);
const [donorProfiles, setDonorProfiles] = useState([]);
const [selectedDonorProfile, setSelectedDonorProfile] = useState({});
```

#### **2. Fetch Emergency Requests**
```javascript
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
            // Set default selection to main profile
            if (res.data.length > 0) {
                const defaults = {};
                res.data.forEach(profile => {
                    defaults[profile.id] = profile.id;
                });
                setSelectedDonorProfile(defaults);
            }
        }
    } catch (err) {
        console.error('Failed to fetch donor profiles:', err);
    }
};
```

#### **3. Handle Accept Request**
```javascript
const handleAcceptRequest = async (requestId) => {
    const selectedProfile = selectedDonorProfile[requestId];
    
    if (!selectedProfile) {
        alert('Please select a donor profile');
        return;
    }
    
    try {
        const res = await api.post('/donor/accept-request', {
            request_id: requestId,
            donor_profile_id: selectedProfile
        });
        
        if (res?.success) {
            alert('Request accepted successfully! The receiver can now see your details.');
            fetchEmergencyRequests(); // Refresh list
        }
    } catch (err) {
        alert('Failed to accept request: ' + (err.response?.data?.message || 'Unknown error'));
    }
};
```

#### **4. Render Emergency Requests Section**
```javascript
case 'Emergency Requests':
    return (
        <div className="section-content">
            <h1>Emergency Blood Requests</h1>
            <p className="text-gray-600">Requests from your district - Help save lives!</p>
            
            {emergencyRequests.length === 0 ? (
                <div className="empty-state">
                    <AlertCircle size={48} className="text-gray-400" />
                    <p>No emergency requests in your area</p>
                </div>
            ) : (
                <div className="requests-grid">
                    {emergencyRequests.map(req => (
                        <div 
                            key={req._id} 
                            className={`request-card ${req.is_compatible ? 'compatible' : 'non-compatible'}`}
                        >
                            <div className="request-header">
                                <div>
                                    <h3>{req.receiver_name}</h3>
                                    <span className={`urgency-badge ${req.urgency.toLowerCase()}`}>
                                        {req.urgency}
                                    </span>
                                </div>
                                <div className={`blood-badge ${req.is_compatible ? 'matching' : ''}`}>
                                    {req.blood_group}
                                    {req.is_compatible && <span className="match-indicator">✓ Match</span>}
                                </div>
                            </div>
                            
                            <div className="request-details">
                                <div className="detail-row">
                                    <MapPin size={16} />
                                    <span>{req.hospital || 'Hospital not specified'}</span>
                                </div>
                                <div className="detail-row">
                                    <span>📍 {req.place}, {req.district}</span>
                                </div>
                                <div className="detail-row">
                                    <span>🩸 Units: {req.units || 'Not specified'}</span>
                                </div>
                                <div className="detail-row">
                                    <span>⏰ {new Date(req.created_at).toLocaleString()}</span>
                                </div>
                            </div>
                            
                            {req.status === 'Pending' && (
                                <div className="accept-section">
                                    <label>Select Donor Profile:</label>
                                    <select 
                                        value={selectedDonorProfile[req._id] || ''}
                                        onChange={(e) => setSelectedDonorProfile({
                                            ...selectedDonorProfile,
                                            [req._id]: e.target.value
                                        })}
                                        className="donor-select"
                                    >
                                        <option value="">-- Select Profile --</option>
                                        {donorProfiles.map(profile => (
                                            <option key={profile.id} value={profile.id}>
                                                {profile.name} ({profile.blood_group}) - {profile.type === 'main' ? 'My Profile' : 'Added Donor'}
                                            </option>
                                        ))}
                                    </select>
                                    
                                    <button 
                                        className="accept-btn"
                                        onClick={() => handleAcceptRequest(req._id)}
                                    >
                                        I Am Ready to Donate
                                    </button>
                                </div>
                            )}
                            
                            {req.status === 'Accepted' && (
                                <div className="status-badge accepted">
                                    ✓ Already Accepted
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
```

---

### **File: `frontend/src/pages/dashboards/ReceiverDashboard.jsx`**

#### **1. Add State**
```javascript
const [acceptedRequests, setAcceptedRequests] = useState([]);
const [selectedMatch, setSelectedMatch] = useState(null);
```

#### **2. Fetch Accepted Requests**
```javascript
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
```

#### **3. Handle Status Update**
```javascript
const handleCompleteMatch = async (matchId) => {
    if (!confirm('Mark this donation as completed?')) return;
    
    try {
        const res = await api.put('/receiver/update-donation-status', {
            match_id: matchId,
            status: 'Completed'
        });
        
        if (res?.success) {
            alert('Donation marked as completed!');
            fetchAcceptedRequests();
        }
    } catch (err) {
        alert('Failed to update status');
    }
};
```

#### **4. Render Accepted Requests Section**
```javascript
case 'Accepted Requests':
    return (
        <div className="section-content">
            <h1>Accepted Blood Requests</h1>
            <p>Donors who are ready to help</p>
            
            {acceptedRequests.length === 0 ? (
                <div className="empty-state">
                    <Users size={48} />
                    <p>No donors have accepted your requests yet</p>
                </div>
            ) : (
                <div className="matches-grid">
                    {acceptedRequests.map(match => (
                        <div key={match.match_id} className="match-card">
                            <div className="status-tracker">
                                <div className={`status-step ${match.status === 'Accepted' || match.status === 'Completed' ? 'active' : ''}`}>
                                    Pending
                                </div>
                                <div className={`status-step ${match.status === 'Accepted' ? 'active' : ''}`}>
                                    Accepted
                                </div>
                                <div className={`status-step ${match.status === 'Completed' ? 'active' : ''}`}>
                                    Completed
                                </div>
                            </div>
                            
                            <div className="donor-profile">
                                {match.donor.profile_photo && (
                                    <img 
                                        src={`http://localhost:5000/${match.donor.profile_photo}`}
                                        alt="Donor"
                                        className="profile-photo"
                                    />
                                )}
                                
                                <div className="donor-info">
                                    <h3>{match.donor.name}</h3>
                                    <p>Blood Group: <strong>{match.donor.blood_group}</strong></p>
                                    <p>Age: {match.donor.age}</p>
                                    <p>Phone: <a href={`tel:${match.donor.phone}`}>{match.donor.phone}</a></p>
                                    <p>Location: {match.donor.place}, {match.donor.district}</p>
                                    {match.donor.address && <p>Address: {match.donor.address}</p>}
                                    {match.donor.health_issues && (
                                        <p className="health-note">Health Notes: {match.donor.health_issues}</p>
                                    )}
                                </div>
                                
                                {match.donor.id_proof && (
                                    <button 
                                        className="view-id-btn"
                                        onClick={() => window.open(`http://localhost:5000/${match.donor.id_proof}`, '_blank')}
                                    >
                                        View ID Proof
                                    </button>
                                )}
                            </div>
                            
                            <div className="request-summary">
                                <p>Hospital: {match.request_details.hospital}</p>
                                <p>Urgency: <span className={`urgency-${match.request_details.urgency?.toLowerCase()}`}>
                                    {match.request_details.urgency}
                                </span></p>
                                <p>Units: {match.request_details.units}</p>
                            </div>
                            
                            {match.status === 'Accepted' && (
                                <button 
                                    className="complete-btn"
                                    onClick={() => handleCompleteMatch(match.match_id)}
                                >
                                    Mark as Completed
                                </button>
                            )}
                            
                            {match.status === 'Completed' && (
                                <div className="completed-badge">
                                    ✓ Donation Completed on {new Date(match.completed_at).toLocaleDateString()}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
```

---

### **File: `frontend/src/pages/dashboards/AdminDashboard.jsx`**

#### **Add Donation Matches View in User Details Modal**
```javascript
// In user details modal, add a new tab for "Donation Activity"
const [donationMatches, setDonationMatches] = useState([]);

const fetchUserDonationMatches = async (userId) => {
    try {
        const res = await api.get(`/admin/donation-matches?user_id=${userId}`);
        if (res?.success) {
            setDonationMatches(res.data);
        }
    } catch (err) {
        console.error('Failed to fetch donation matches');
    }
};

// Render in modal
<div className="donation-matches-section">
    <h4>Donation Activity</h4>
    <table>
        <thead>
            <tr>
                <th>Date</th>
                <th>Type</th>
                <th>Blood Group</th>
                <th>Status</th>
                <th>District</th>
            </tr>
        </thead>
        <tbody>
            {donationMatches.map(match => (
                <tr key={match._id}>
                    <td>{new Date(match.created_at).toLocaleDateString()}</td>
                    <td>{match.donor_name ? 'Donated' : 'Received'}</td>
                    <td>{match.blood_group}</td>
                    <td><span className={`status-${match.status.toLowerCase()}`}>{match.status}</span></td>
                    <td>{match.district}</td>
                </tr>
            ))}
        </tbody>
    </table>
</div>
```

---

## 🎨 CSS Styling

### **File: `frontend/src/styles/DonorDashboard.css`**

```css
/* Emergency Requests Section */
.requests-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
    gap: 20px;
    margin-top: 20px;
}

.request-card {
    background: white;
    border-radius: 12px;
    padding: 20px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.1);
    border: 2px solid transparent;
    transition: all 0.3s ease;
}

.request-card.compatible {
    border-color: #10b981;
    background: linear-gradient(to bottom, #f0fdf4, white);
}

.request-card.non-compatible {
    border-color: #e5e7eb;
}

.request-header {
    display: flex;
    justify-content: space-between;
    align-items: start;
    margin-bottom: 15px;
}

.urgency-badge {
    display: inline-block;
    padding: 4px 12px;
    border-radius: 20px;
    font-size: 12px;
    font-weight: 600;
    margin-top: 5px;
}

.urgency-badge.critical {
    background: #fee2e2;
    color: #dc2626;
}

.urgency-badge.normal {
    background: #dbeafe;
    color: #2563eb;
}

.blood-badge {
    background: #f3f4f6;
    padding: 8px 16px;
    border-radius: 8px;
    font-weight: bold;
    font-size: 18px;
}

.blood-badge.matching {
    background: linear-gradient(135deg, #10b981, #059669);
    color: white;
}

.match-indicator {
    display: block;
    font-size: 11px;
    margin-top: 2px;
}

.request-details {
    margin: 15px 0;
}

.detail-row {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 8px 0;
    color: #6b7280;
    font-size: 14px;
}

.accept-section {
    margin-top: 20px;
    padding-top: 15px;
    border-top: 1px solid #e5e7eb;
}

.accept-section label {
    display: block;
    font-weight: 600;
    margin-bottom: 8px;
    color: #374151;
}

.donor-select {
    width: 100%;
    padding: 10px;
    border: 2px solid #e5e7eb;
    border-radius: 8px;
    margin-bottom: 12px;
    font-size: 14px;
}

.accept-btn {
    width: 100%;
    padding: 12px;
    background: linear-gradient(135deg, #ef4444, #dc2626);
    color: white;
    border: none;
    border-radius: 8px;
    font-weight: 600;
    cursor: pointer;
    transition: transform 0.2s;
}

.accept-btn:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(239, 68, 68, 0.3);
}

.status-badge.accepted {
    background: #d1fae5;
    color: #065f46;
    padding: 10px;
    border-radius: 8px;
    text-align: center;
    font-weight: 600;
}
```

### **File: `frontend/src/styles/ReceiverDashboard.css`**

```css
/* Accepted Requests Section */
.matches-grid {
    display: grid;
    gap: 24px;
    margin-top: 20px;
}

.match-card {
    background: white;
    border-radius: 16px;
    padding: 24px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.08);
}

.status-tracker {
    display: flex;
    justify-content: space-between;
    margin-bottom: 24px;
    position: relative;
}

.status-tracker::before {
    content: '';
    position: absolute;
    top: 50%;
    left: 0;
    right: 0;
    height: 2px;
    background: #e5e7eb;
    z-index: 0;
}

.status-step {
    background: white;
    padding: 8px 16px;
    border-radius: 20px;
    border: 2px solid #e5e7eb;
    font-size: 13px;
    font-weight: 600;
    color: #9ca3af;
    position: relative;
    z-index: 1;
}

.status-step.active {
    background: linear-gradient(135deg, #3b82f6, #2563eb);
    color: white;
    border-color: #3b82f6;
}

.donor-profile {
    display: flex;
    gap: 20px;
    align-items: start;
    margin: 20px 0;
    padding: 20px;
    background: #f9fafb;
    border-radius: 12px;
}

.profile-photo {
    width: 120px;
    height: 120px;
    border-radius: 12px;
    object-fit: cover;
    border: 3px solid white;
    box-shadow: 0 2px 8px rgba(0,0,0,0.1);
}

.donor-info h3 {
    margin: 0 0 10px 0;
    color: #111827;
}

.donor-info p {
    margin: 6px 0;
    color: #6b7280;
    font-size: 14px;
}

.donor-info strong {
    color: #111827;
}

.health-note {
    background: #fef3c7;
    padding: 8px;
    border-radius: 6px;
    margin-top: 10px;
    font-size: 13px;
}

.view-id-btn {
    padding: 8px 16px;
    background: #3b82f6;
    color: white;
    border: none;
    border-radius: 6px;
    cursor: pointer;
    font-size: 13px;
}

.request-summary {
    background: white;
    padding: 15px;
    border-radius: 8px;
    margin: 15px 0;
    border-left: 4px solid #3b82f6;
}

.complete-btn {
    width: 100%;
    padding: 14px;
    background: linear-gradient(135deg, #10b981, #059669);
    color: white;
    border: none;
    border-radius: 10px;
    font-weight: 600;
    font-size: 16px;
    cursor: pointer;
    transition: transform 0.2s;
}

.complete-btn:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 16px rgba(16, 185, 129, 0.3);
}

.completed-badge {
    background: #d1fae5;
    color: #065f46;
    padding: 14px;
    border-radius: 10px;
    text-align: center;
    font-weight: 600;
}
```

---

## ✅ Testing Checklist

### Backend Tests
- [ ] Emergency requests filtered by district
- [ ] Blood compatibility logic works correctly
- [ ] Sub-profiles fetched properly
- [ ] Accept request creates match and updates status
- [ ] Receiver can see full donor details after acceptance
- [ ] Complete status updates both match and request
- [ ] History entries created on completion
- [ ] Admin can view all matches

### Frontend Tests
- [ ] Emergency requests display correctly
- [ ] Compatible blood groups highlighted
- [ ] Donor profile dropdown populated
- [ ] Accept button works
- [ ] Status updates in real-time
- [ ] Receiver sees donor details
- [ ] Complete button works
- [ ] No console errors
- [ ] No white screens
- [ ] Responsive design

### Integration Tests
- [ ] Full flow: Request → Accept → Complete
- [ ] Multiple donors can accept same request (should prevent)
- [ ] District filtering works
- [ ] Admin panel shows activity
- [ ] History visible to both parties

---

## 📝 Assumptions Made

1. **District field exists** in both `users` and role-specific collections
2. **Blood group field** is stored in donor/receiver profiles
3. **Sub-profiles** use `donor_sub_profiles` collection
4. **Universal blood compatibility** logic (O- universal donor, AB+ universal receiver)
5. **Only pending requests** shown to donors
6. **One acceptance per request** (first come first serve)
7. **Receiver controls completion** status
8. **No real-time notifications** (status updates only)
9. **Profile photos and ID proofs** stored in `uploads/` directory
10. **JWT authentication** already implemented and working

---

## 🚀 Deployment Steps

1. **Backend**: Add new routes to `app.py` blueprint registration (already done)
2. **Database**: Run index creation (automatic on startup)
3. **Frontend**: Update dashboard components
4. **CSS**: Add new styles
5. **Test**: Run through complete flow
6. **Deploy**: Push to production

---

## 📌 Future Enhancements (Out of Scope)

- Real-time WebSocket notifications
- SMS/Email alerts
- GPS distance calculation
- Rating system for donors
- Donation certificates
- Blood group verification badges
- Multi-language support

---

**Implementation Ready!** ✅
