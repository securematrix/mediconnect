# 🧪 Emergency Blood Request Workflow - Testing Guide

## 📋 **Pre-Testing Checklist**

✅ Backend running on: http://127.0.0.1:5000  
✅ Frontend running on: http://localhost:5174  
✅ MongoDB connected successfully  

---

## 🎯 **Complete Testing Workflow**

### **Step 1: Create Test Accounts**

#### **1.1 Create Receiver Account**
1. Open browser: http://localhost:5174
2. Click **"Sign Up"**
3. Fill in the form:
   - **Full Name:** Test Receiver
   - **Email:** receiver@test.com
   - **Password:** Test@123
   - **Phone:** 9876543210
   - **Role:** Select **"Receiver"**
   - **District:** Select **"Ernakulam"** (important: same district for testing)
   - **Place:** Kochi
   - **Address:** Test Address, Kochi
4. Click **"Register"**
5. **Logout** after registration

#### **1.2 Create Donor Account**
1. Click **"Sign Up"** again
2. Fill in the form:
   - **Full Name:** Test Donor
   - **Email:** donor@test.com
   - **Password:** Test@123
   - **Phone:** 9876543211
   - **Role:** Select **"Donor"**
   - **District:** Select **"Ernakulam"** (MUST be same as receiver)
   - **Place:** Kakkanad
   - **Address:** Test Address, Kakkanad
3. Click **"Register"**
4. **Logout** after registration

---

### **Step 2: Complete Donor Profile**

1. **Login as Donor** (donor@test.com / Test@123)
2. Click **"Dashboard"** in header
3. Navigate to **"Donate Blood / Organ"** tab
4. Fill in the donation wizard:
   
   **Step 1: Basic Details**
   - Full Name: Test Donor (auto-filled)
   - Phone: 9876543211 (auto-filled)
   - Blood Group: **O+** (select this)
   - Age: 25
   - Weight: 60
   - District: Ernakulam (auto-filled)
   - Place: Kakkanad (auto-filled)
   - **Click on map** to pin location
   - **Upload ID Proof** (any image file)
   - Click **"Next Step"**
   
   **Step 2: Health Declaration**
   - Leave "Do you have health issues?" **unchecked**
   - Check ✅ "I confirm my vitals are within normal range"
   - Click **"Next Step"**
   
   **Step 3: Eligibility Rules**
   - Click **"Next Step"**
   
   **Step 4: Consent**
   - Check ✅ "I consent to donate"
   - Click **"Submit"**

5. Wait for success message
6. **Keep logged in as Donor**

---

### **Step 3: Create Emergency Blood Request (Receiver)**

1. **Open new incognito/private window**
2. Go to http://localhost:5174
3. **Login as Receiver** (receiver@test.com / Test@123)
4. Click **"Dashboard"**
5. Navigate to **"Request Blood"** tab
6. Fill in the form:
   - **Patient Name:** Emergency Patient
   - **Mobile Number:** 9876543212
   - **Blood Group:** **A+** (compatible with O+)
   - **Units Needed:** 2
   - **Urgency:** Select **"Critical"**
   - **Hospital Name:** Medical Trust Hospital
   - **Click on map** to pin hospital location
   - **Additional Information:** Urgent surgery required
7. Click **"Submit Emergency Request"**
8. Wait for success message
9. **Keep this window open**

---

### **Step 4: Donor Accepts Request**

1. **Switch back to Donor window**
2. Navigate to **"Emergency Requests"** tab
3. **Verify you can see:**
   - ✅ The emergency request card
   - ✅ Patient name: "Emergency Patient"
   - ✅ Blood group: **A+** with **green highlighting** (compatible)
   - ✅ "✓ Match" badge
   - ✅ Urgency: "Critical" (red badge)
   - ✅ Hospital: Medical Trust Hospital
   - ✅ Location: Kochi, Ernakulam
   - ✅ Units: 2
   - ✅ Timestamp

4. **Select Donor Profile:**
   - In the dropdown, select **"Test Donor (O+) - My Profile"**

5. Click **"I Am Ready to Donate"** button

6. **Verify success:**
   - ✅ Alert: "Request accepted successfully! The receiver can now see your details."
   - ✅ Card updates to show "✓ Already Accepted"

---

### **Step 5: Receiver Views Donor Details**

1. **Switch to Receiver window**
2. Navigate to **"Request History"** tab
3. **Verify you can see:**
   
   **Accepted Donations Section:**
   - ✅ Section header: "✓ Accepted Donations"
   - ✅ Green bordered card
   - ✅ Donor profile photo or initials
   - ✅ Donor name: "Test Donor"
   - ✅ Location: Kakkanad, Ernakulam
   - ✅ Status badge: "Accepted" (blue)
   - ✅ Blood Group: O+
   - ✅ Age: 25 years
   - ✅ Contact: 9876543211
   - ✅ Accepted date
   - ✅ Full address displayed
   - ✅ Three action buttons visible

4. **Test Call Button:**
   - Click **"📞 Call Donor"**
   - ✅ Verify phone dialer opens with number 9876543211

---

### **Step 6: Mark Donation as Completed**

1. In the Receiver window (Request History tab)
2. Click **"✓ Mark as Completed"** button
3. **Verify:**
   - ✅ Alert: "Donation marked as Completed!"
   - ✅ Status badge changes to "Completed" (green)
   - ✅ Action buttons disappear
   - ✅ Shows "✓ Completed on [date]"

---

### **Step 7: Verify Database (Optional)**

If you have MongoDB Compass or mongo shell:

```javascript
// Check donation_matches collection
db.donation_matches.find().pretty()

// Should show:
{
  request_id: ObjectId(...),
  receiver_id: ObjectId(...),
  donor_profile_id: ObjectId(...),
  donor_user_id: ObjectId(...),
  status: "Completed",
  district: "Ernakulam",
  blood_group: "A+",
  created_at: ISODate(...),
  completed_at: ISODate(...)
}

// Check blood_requests collection
db.blood_requests.find({ status: "Completed" }).pretty()

// Check donation_history collection
db.donation_history.find().pretty()
```

---

## 🧪 **Additional Test Scenarios**

### **Test 2: Incompatible Blood Group**

1. **As Receiver:** Create request for **AB-** blood
2. **As Donor (O+):** Go to Emergency Requests
3. **Verify:**
   - ✅ Request shows with **gray border** (not green)
   - ✅ Blood group badge is gray
   - ✅ **NO** "✓ Match" indicator
   - ✅ Can still accept (universal donation allowed)

---

### **Test 3: Multiple Donor Profiles**

1. **As Donor:** Go to "Donate Blood / Organ"
2. **Toggle ON** "Adding another person"
3. Fill in family member details:
   - Name: Family Member
   - Blood Group: B+
   - Age: 30
   - Weight: 65
   - Upload ID proof
4. Complete wizard
5. **As Receiver:** Create request for B+ blood
6. **As Donor:** Go to Emergency Requests
7. **Verify:**
   - ✅ Dropdown shows 2 options:
     - "Test Donor (O+) - My Profile"
     - "Family Member (B+) - Added Donor"
   - ✅ Can select either profile
   - ✅ Accept works with sub-profile

---

### **Test 4: Cancel Donation**

1. **As Receiver:** Create new blood request
2. **As Donor:** Accept the request
3. **As Receiver:** Go to Request History
4. Click **"✕ Cancel"** button
5. Confirm the dialog
6. **Verify:**
   - ✅ Alert: "Donation marked as Cancelled!"
   - ✅ Status updates to "Cancelled"

---

### **Test 5: Different Districts (No Match)**

1. **Create new donor** with district: **"Kollam"**
2. **As Receiver (Ernakulam):** Create blood request
3. **As Donor (Kollam):** Go to Emergency Requests
4. **Verify:**
   - ✅ Shows "No emergency requests in your area"
   - ✅ Request is NOT visible (district mismatch)

---

## ✅ **Success Criteria Checklist**

### **Donor Dashboard:**
- [ ] Emergency Requests tab loads without errors
- [ ] Requests from same district are visible
- [ ] Blood compatibility highlighting works
- [ ] Donor profile dropdown populates
- [ ] Accept button works
- [ ] Success message appears
- [ ] Card updates to "Already Accepted"

### **Receiver Dashboard:**
- [ ] Request History tab loads without errors
- [ ] Accepted Donations section appears
- [ ] Donor profile photo/initials display
- [ ] All donor details are visible
- [ ] Call button opens phone dialer
- [ ] Mark as Completed works
- [ ] Cancel button works
- [ ] Status updates in real-time

### **Backend:**
- [ ] No errors in backend console
- [ ] All API endpoints respond successfully
- [ ] Database entries created correctly
- [ ] Indexes are working (fast queries)

### **Database:**
- [ ] `donation_matches` collection has entries
- [ ] `blood_requests` status updates
- [ ] `donation_history` created on completion

---

## 🐛 **Troubleshooting**

### **Issue: "No emergency requests in your area"**
**Solution:** Ensure donor and receiver are in the **same district**

### **Issue: Donor profile dropdown is empty**
**Solution:** Complete donor profile first (Donate Blood/Organ wizard)

### **Issue: Request not showing for donor**
**Solution:** Check request status is "Pending" in database

### **Issue: Backend errors**
**Solution:** Check MongoDB connection, verify all collections exist

### **Issue: Frontend errors**
**Solution:** Check browser console (F12), verify API endpoints are correct

---

## 📊 **Expected Console Logs**

### **Backend (when accepting request):**
```
127.0.0.1 - - [date] "GET /api/donor/emergency-requests HTTP/1.1" 200 -
127.0.0.1 - - [date] "GET /api/donor/sub-profiles HTTP/1.1" 200 -
127.0.0.1 - - [date] "POST /api/donor/accept-request HTTP/1.1" 201 -
```

### **Backend (when marking complete):**
```
127.0.0.1 - - [date] "GET /api/receiver/accepted-requests HTTP/1.1" 200 -
127.0.0.1 - - [date] "PUT /api/receiver/update-donation-status HTTP/1.1" 200 -
```

---

## 🎉 **Testing Complete!**

If all tests pass, your Emergency Blood Request Workflow is **fully functional** and ready for production use!

**Next Steps:**
- Add real user data
- Test with multiple concurrent users
- Monitor performance
- Add notifications (optional enhancement)
- Deploy to production

