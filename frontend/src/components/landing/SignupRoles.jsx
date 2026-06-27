import React from 'react';
import { Link } from 'react-router-dom';
import '../../styles/LandingPage.css';

const roles = [
    { name: 'Donor', icon: '🩸', path: '/signup/donor', desc: 'Save lives by donating blood to those in need.' },
    { name: 'Receiver', icon: '🏥', path: '/signup/receiver', desc: 'Request blood or medical assistance quickly.' },
    { name: 'Hospital', icon: '🏢', path: '/signup/hospital', desc: 'Manage emergencies and coordinate with volunteers.' },
    { name: 'Ambulance', icon: '🚑', path: '/signup/ambulance', desc: 'Provide rapid transport for critical cases.' },
    { name: 'Volunteer', icon: '🤝', path: '/signup/volunteer', desc: 'Join our local rescue network and help others.' },
    { name: 'Elderly User', icon: '👴', path: '/signup/elderly', desc: 'Get immediate SOS assistance and care.' }
];

const SignupRoles = () => {
    return (
        <section id="signup-roles" className="signup-roles-section">
            <div className="section-title">
                <h2>Join Our Network</h2>
                <p>Select your role to get started with MediConnect's life-saving community.</p>
            </div>
            <div className="roles-grid animate-section">
                {roles.map((role, index) => (
                    <Link key={index} to={role.path} className="role-card">
                        <span className="role-icon">{role.icon}</span>
                        <h3>{role.name}</h3>
                        <p>{role.desc}</p>
                    </Link>
                ))}
            </div>
        </section>
    );
};

export default SignupRoles;
