import React, { useState } from 'react';
import '../../styles/LandingPage.css';

const ContactSection = () => {
    const [status, setStatus] = useState('');

    const handleSubmit = (e) => {
        e.preventDefault();
        setStatus('Message sent successfully! We will get back to you soon.');
        e.target.reset();
        setTimeout(() => setStatus(''), 5000);
    };

    return (
        <section id="contact" className="contact-section">
            <div className="contact-container">
                <div className="contact-form-glass">
                    <h2>Get In Touch</h2>
                    <p>Have questions? Reach out to our 24/7 support team.</p>
                    {status && <div className="success-message" style={{ color: 'var(--primary-green)', marginBottom: '20px', fontWeight: 'bold' }}>{status}</div>}
                    <form onSubmit={handleSubmit}>
                        <div className="form-group">
                            <input type="text" placeholder="Your Name" className="glass-input" required />
                        </div>
                        <div className="form-group">
                            <input type="email" placeholder="Email Address" className="glass-input" required />
                        </div>
                        <div className="form-group">
                            <input type="text" placeholder="Subject" className="glass-input" required />
                        </div>
                        <div className="form-group">
                            <textarea placeholder="Message" className="glass-input" rows="5" required></textarea>
                        </div>
                        <button type="submit" className="submit-btn">Send Now</button>
                    </form>
                </div>

                <div className="contact-details">
                    <h2>Contact Information</h2>
                    <div className="contact-item">
                        <i>📍</i>
                        <div>
                            <h4>Our Office</h4>
                            <p>2443 Oak Ridge Omaha, QA 45065</p>
                        </div>
                    </div>
                    <div className="contact-item">
                        <i>📞</i>
                        <div>
                            <h4>Phone Number</h4>
                            <p>+6282 4032 567</p>
                        </div>
                    </div>
                    <div className="contact-item">
                        <i>📧</i>
                        <div>
                            <h4>Email Address</h4>
                            <p>support@mediconnect.com</p>
                        </div>
                    </div>

                    <div className="demo-map">
                        <img src="/assets/contact_map_placeholder.png" alt="Demo Map" />
                    </div>
                </div>
            </div>
        </section>
    );
};

export default ContactSection;
