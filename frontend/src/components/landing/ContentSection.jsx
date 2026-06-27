import React from 'react';
import '../../styles/LandingPage.css';

const ContentSection = () => (
    <section id="why" className="content-section">
        <div className="content-grid">
            <div className="content-info">
                <h2>Why Trust MediConnect?</h2>
                <p>We are more than just a platform; we are a lifeline. Our mission is to ensure that no emergency goes unanswered and no resource goes wasted.</p>

                <h3>Real-time Coordination</h3>
                <p>Our intelligent matching engine synchronizes ambulances, hospitals, and donors instantly, shaving off critical seconds when it matters most.</p>

                <h3>Location-Based Precision</h3>
                <p>Using advanced geolocation, we connect you to the nearest available help, ensuring the fastest possible response time in any situation.</p>

                <h3>Secure & Transparent</h3>
                <p>Your data security is our priority. With role-based dashboards and encrypted communication, we ensure a safe and transparent emergency network.</p>
            </div>
            <div className="content-image">
                <img src="/assets/hero_community.png" alt="Community Impact" style={{ width: '100%', borderRadius: '20px', boxShadow: '0 20px 40px rgba(0,0,0,0.2)' }} />
            </div>
        </div>
    </section>
);

export default ContentSection;
