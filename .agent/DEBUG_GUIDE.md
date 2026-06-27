# 🐛 LOGIN/SIGNUP DEBUG GUIDE

## ✅ **Debug Logging Added**

I've added comprehensive debug logging to both login and signup endpoints. Now you can see exactly what's happening at each step.

---

## 📊 **What You'll See in Backend Terminal**

### **When Someone Tries to Login:**

```
============================================================
🔵 LOGIN REQUEST RECEIVED
============================================================
📧 Email: donorjohn@gmail.comm

🔍 Step 1: Looking up user in database...
✅ User found: Test Donor (Donor)

🔍 Step 2: Verifying password...
✅ Password correct

🔍 Step 3: Checking account status...
   Status: active
✅ Account status is active

🔍 Step 4: Generating JWT token...
✅ Token generated: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

🔍 Step 5: Updating last login...
✅ Last login updated

============================================================
🟢 LOGIN SUCCESSFUL
User: Test Donor
Email: donorjohn@gmail.comm
Role: Donor
District: Ernakulam
Redirect to: /donor#dashboard
============================================================
```

### **When Someone Tries to Signup:**

```
============================================================
🔵 SIGNUP REQUEST RECEIVED
============================================================
📝 Form Data Keys: ['full_name', 'email', 'phone', 'password', 'role', 'district', 'place', 'address']
📎 Files Uploaded: ['profile_picture', 'government_id']
📧 Email: newuser@test.com
👤 Role: Donor
📍 District: Ernakulam

🔍 Step 1: Validating required fields...
✅ All required fields present

🔍 Step 2: Checking file uploads...
✅ Both files present

🔍 Step 3: Checking database uniqueness...
✅ Email and phone are unique

🔍 Step 4: Creating user entry...
✅ User created with ID: 67b1234567890abcdef12345

🔍 Step 5: Uploading files...
✅ Profile photo saved: uploads/profile_photos/67b1234567890abcdef12345_profile.jpg
✅ ID proof saved: uploads/id_proofs/67b1234567890abcdef12345_id.jpg
✅ User updated with file paths

🔍 Step 6: Creating Donor profile...
✅ Donor profile created

============================================================
🟢 SIGNUP SUCCESSFUL
User ID: 67b1234567890abcdef12345
Email: newuser@test.com
Role: Donor
============================================================
```

---

## 🔍 **Common Error Scenarios**

### **1. Login - User Not Found**
```
============================================================
🔵 LOGIN REQUEST RECEIVED
============================================================
📧 Email: wrongemail@test.com

🔍 Step 1: Looking up user in database...
❌ User not found: wrongemail@test.com
```
**Fix:** Check email spelling, or create account first

---

### **2. Login - Wrong Password**
```
🔍 Step 2: Verifying password...
❌ Password mismatch
   Expected: Correct@123
   Received: Wrong@123
```
**Fix:** Enter correct password

---

### **3. Login - Account Pending**
```
🔍 Step 3: Checking account status...
   Status: pending
❌ Account pending approval
```
**Fix:** Wait for admin approval (for Hospital/Ambulance/Volunteer/Blood Bank roles)

---

### **4. Signup - Missing Files**
```
🔍 Step 2: Checking file uploads...
❌ Missing files. Profile: False, ID: False
```
**Fix:** Upload both profile picture AND government ID

---

### **5. Signup - Email Already Exists**
```
🔍 Step 3: Checking database uniqueness...
❌ Email already exists: test@test.com
```
**Fix:** Use different email or login with existing account

---

### **6. Signup - Phone Already Exists**
```
🔍 Step 3: Checking database uniqueness...
❌ Phone already exists: 9876543210
```
**Fix:** Use different phone number

---

## 🧪 **How to Debug Your Issue**

### **Step 1: Watch Backend Terminal**
Keep the backend terminal visible while testing. You'll see:
- Every login/signup attempt
- Exactly which step is failing
- Detailed error messages

### **Step 2: Try to Login**
1. Open http://localhost:5174
2. Click "Login"
3. Enter credentials:
   - Email: `donorjohn@gmail.comm`
   - Password: `Donorjohn@123`
4. Click "Login"
5. **Watch backend terminal** - you'll see all the debug output

### **Step 3: Check What Failed**
Look for ❌ symbols in the terminal output. They show exactly what went wrong.

---

## 📋 **Debug Checklist**

### **Login Not Working?**

Check backend terminal for:
- [ ] Is "🔵 LOGIN REQUEST RECEIVED" showing? (If no, frontend not sending request)
- [ ] Is user found? (If no, email is wrong or user doesn't exist)
- [ ] Is password correct? (If no, password is wrong)
- [ ] Is account status active? (If no, account is pending/blocked)
- [ ] Is token generated? (If no, JWT configuration issue)
- [ ] Does it say "🟢 LOGIN SUCCESSFUL"? (If yes, login worked!)

### **Signup Not Working?**

Check backend terminal for:
- [ ] Is "🔵 SIGNUP REQUEST RECEIVED" showing? (If no, frontend not sending request)
- [ ] Are all form fields present? (If no, form is incomplete)
- [ ] Are both files uploaded? (If no, missing profile picture or ID)
- [ ] Is email unique? (If no, email already registered)
- [ ] Is phone unique? (If no, phone already registered)
- [ ] Is user created? (If no, database issue)
- [ ] Are files saved? (If no, file upload issue)
- [ ] Does it say "🟢 SIGNUP SUCCESSFUL"? (If yes, signup worked!)

---

## 🔧 **Test Login Now**

### **Method 1: Use Existing Account**
```
Email: donorjohn@gmail.comm
Password: Donorjohn@123
```

### **Method 2: Check All Available Accounts**
Run this command to see all users:
```bash
cd c:\Mediconnect\backend
python check_users.py
```

---

## 📊 **Backend Terminal Commands**

### **View Backend Logs:**
The backend terminal (running `python app.py`) will show all debug output automatically.

### **Test Login Directly:**
```bash
cd c:\Mediconnect\backend
python test_login.py
```

### **Check Database Users:**
```bash
cd c:\Mediconnect\backend
python check_users.py
```

---

## 🎯 **What to Look For**

### **Successful Login:**
```
🟢 LOGIN SUCCESSFUL
Redirect to: /donor#dashboard
```
Then check browser:
- URL should change to: `http://localhost:5174/donor#dashboard`
- Dashboard should be visible

### **Successful Signup:**
```
🟢 SIGNUP SUCCESSFUL
User ID: [some ID]
```
Then try logging in with the new credentials.

---

## 🐛 **Still Having Issues?**

### **Share This Information:**
1. Copy the backend terminal output (the debug logs)
2. Share what you see in browser console (F12)
3. Share what error message you see on screen

### **Common Issues:**

**"Server error please try again"**
- Check backend terminal for the full error with traceback
- Usually means: missing files, database issue, or validation error

**"Invalid email or password"**
- Check backend terminal to see if user was found
- Verify you're using correct credentials from `check_users.py`

**Page doesn't redirect after login**
- Check browser console (F12) for JavaScript errors
- Verify frontend is running on http://localhost:5174

---

## ✅ **Summary**

**Debug logging is now active!**

Every login and signup attempt will show:
- ✅ What succeeded (green checkmarks)
- ❌ What failed (red X marks)
- 📊 Detailed information at each step
- 🔴 Full error tracebacks if something crashes

**Just watch the backend terminal while testing to see exactly what's happening!**

