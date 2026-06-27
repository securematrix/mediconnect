# DATA FLOW DIAGRAM (DFD) DOCUMENTATION
# PROJECT: MEDICONNECT SYSTEM

---

## 1. DFD LEVEL 0: PROPOSED SYSTEM (CONTEXT DIAGRAM)

The context diagram illustrates the interaction between the central **MediConnect System** and its external entities (roles).

```text
                                  +-----------------------+
        [ request ] ------------> |                       | <------------ [ request ]
  ADMIN                           |                       |                           DONOR
        [ response ] <----------- |                       | -----------> [ response ]
                                  |                       |
                                  |                       |
        [ request ] ------------> |                       | <------------ [ request ]
 RECEIVER                         |      MEDICONNECT      |                         VOLUNTEER
        [ response ] <----------- |        SYSTEM         | -----------> [ response ]
                                  |                       |
                                  |                       |
        [ request ] ------------> |                       | <------------ [ request ]
AMBULANCE                         |                       |                          HOSPITAL
        [ response ] <----------- |                       | -----------> [ response ]
                                  |                       |
                                  +-----------------------+
                                              ^
                                              |
                          [ request ] --------+-------- [ response ]
                                           ELDERLY
```

---

## 2. DFD LEVEL 1: ROLE-WISE FUNCTIONAL BREAKDOWN

### LEVEL 1: ADMINISTRATIVE MODULE (ADMIN)
The Admin manages the entire ecosystem and monitors system logs.

- **Login Process**: Authenticates Admin credentials against the `users` table.
- **Data Stores**: `users`, `donors`, `receivers`, `volunteers`, `ambulances`, `hospitals`, `elderly`, `blood_requests`, `emergencies`, `ambulance_requests`, `logs`.

```text
[ ADMIN ] --request--> (1.1 Login) --view--> [users]
   |
   +--request--> (1.2 System Analytics) --view--> [All Tables]
   |
   +--request--> (1.3 User Management) --view/update/delete--> [users / donors / receivers / volunteers]
   |
   +--request--> (1.4 Monitor Emergencies) --view--> [emergencies / blood_requests]
   |
   +--request--> (1.5 Activity Tracking) --view--> [logs]
```

---

### LEVEL 1.2: DONOR MODULE
Donors manage their blood group availability and respond to blood/organ requests.

- **Login Process**: Authenticates Donor credentials against the `users` table.
- **Data Stores**: `users`, `donors`, `blood_requests`.

```text
[ DONOR ] --request--> (2.1 Login) --view--> [users]
   |
   +--request--> (2.2 Manage Profile) --update--> [donors]
   |
   +--request--> (2.3 View Nearby Requests) --view--> [blood_requests]
   |
   +--request--> (2.4 Accept Request) --update--> [blood_requests]
   |
   +--request--> (2.5 Donation History) --view--> [blood_requests]
```

---

### LEVEL 1.3: RECEIVER MODULE
Receivers post requests for blood or organs and track their fulfillment.

- **Login Process**: Authenticates Receiver credentials against the `users` table.
- **Data Stores**: `users`, `receivers`, `blood_requests`.

```text
[ RECEIVER ] --request--> (3.1 Login) --view--> [users]
   |
   +--request--> (3.2 Create Blood Request) --add--> [blood_requests]
   |
   +--request--> (3.3 Manage My Requests) --view/update--> [blood_requests]
   |
   +--request--> (3.4 Cancel Request) --update--> [blood_requests]
```

---

### LEVEL 1.4: VOLUNTEER MODULE
Volunteers respond to real-time SOS alerts triggered by elderly users.

- **Login Process**: Authenticates Volunteer credentials against the `users` table.
- **Data Stores**: `users`, `volunteers`, `emergencies`.

```text
[ VOLUNTEER ] --request--> (4.1 Login) --view--> [users]
   |
   +--request--> (4.2 Scan SOS Alerts) --view--> [emergencies]
   |
   +--request--> (4.3 Accept Emergency) --update--> [emergencies]
   |
   +--request--> (4.4 Case History Logs) --view--> [emergencies]
```

---

### LEVEL 1.5: AMBULANCE MODULE
Ambulances handle transportation requests dispatched by hospitals.

- **Login Process**: Authenticates Ambulance credentials against the `users` table.
- **Data Stores**: `users`, `ambulances`, `ambulance_requests`.

```text
[ AMBULANCE ] --request--> (5.1 Login) --view--> [users]
   |
   +--request--> (5.2 View Trip Requests) --view--> [ambulance_requests]
   |
   +--request--> (5.3 Accept Trip) --update--> [ambulance_requests]
   |
   +--request--> (5.4 Complete Assignment) --update--> [ambulance_requests / ambulances]
   |
   +--request--> (5.5 Update Duty Status) --update--> [ambulances]
```

---

### LEVEL 1.6: HOSPITAL MODULE
Hospitals manage patient intake and coordinate with ambulances for emergencies.

- **Login Process**: Authenticates Hospital credentials against the `users` table.
- **Data Stores**: `users`, `hospitals`, `emergencies`, `ambulance_requests`, `ambulances`.

```text
[ HOSPITAL ] --request--> (6.1 Login) --view--> [users]
   |
   +--request--> (6.2 Monitor Emergencies) --view--> [emergencies]
   |
   +--request--> (6.3 Accept Patient) --update--> [emergencies]
   |
   +--request--> (6.4 Request Ambulance) --add--> [ambulance_requests]
   |
   +--request--> (6.5 Search Nearby Ambulances) --view--> [ambulances]
```

---

### LEVEL 1.7: ELDERLY MODULE
Elderly users can trigger immediate SOS alerts and share live location during emergencies.

- **Login Process**: Authenticates Elderly credentials against the `users` table.
- **Data Stores**: `users`, `elderly`, `emergencies`.

```text
[ ELDERLY ] --request--> (7.1 Login) --view--> [users]
   |
   +--request--> (7.2 Trigger SOS Alert) --add--> [emergencies]
   |
   +--request--> (7.3 Live Location Sync) --update--> [elderly]
   |
   +--request--> (7.4 SOS History) --view--> [emergencies]
```
