import React from 'react';
import { Link } from 'react-router-dom';
import '../../styles/LandingPage.css';

const Footer = () => (
    <footer className="public-footer" id="contact">
        <div className="footer-col">
            <div className="logo" style={{ marginBottom: '20px' }}>
                <img src="/assets/logo.png" alt="MediConnect" style={{ height: '40px' }} />
                <span style={{ color: 'white', fontSize: '1.5rem', fontWeight: '800', marginLeft: '10px' }}>MediConnect</span>
            </div>
            <p>Your trusted partner in emergency healthcare coordination. Connecting lives through technology and empathy.</p>
            <div className="social-links">
                <a href="#" aria-label="Facebook">FB</a>
                <a href="#" aria-label="Twitter">TW</a>
                <a href="#" aria-label="Instagram">IG</a>
                <a href="#" aria-label="LinkedIn">LI</a>
            </div>
        </div>
        <div className="footer-col">
            <h4>Quick Links</h4>
            <ul>
                <li><a href="/">Home</a></li>
                <li><a href="#about">About Us</a></li>
                <li><a href="#services">Our Services</a></li>
                <li><a href="#why">Why Us</a></li>
            </ul>
        </div>
        <div className="footer-col">
            <h4>Resources</h4>
            <ul>
                <li><Link to="/signup?role=Donor">Become a Donor</Link></li>
                <li><Link to="/signup?role=Volunteer">Join as Volunteer</Link></li>
                <li><Link to="/login">User Login</Link></li>
                <li><Link to="/admin/login">Admin Portal</Link></li>
                <li><a href="#">Privacy Policy</a></li>
            </ul>
        </div>
        <div className="footer-col">
            <h4>Contact Us</h4>
            <p>📍 123 Healthcare Ave, Medicity</p>
            <p>📞 +91 800-MEDICON</p>
            <p>✉️ support@mediconnect.com</p>
        </div>
        <div className="footer-bottom">
            <p>© {new Date().getFullYear()} MediConnect Healthcare Network. All rights reserved. Designed for Excellence.</p>
        </div>
    </footer>
);

export default Footer;
