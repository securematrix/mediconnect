import React from 'react';
import { Droplet, MessageCircle, Heart, Trophy, Users, AlertCircle, List, Star, ShieldCheck, ChevronRight } from 'lucide-react';
import '../../styles/DonorServicesSection.css';

const DonorServicesSection = () => {
    return (
        <section className="donor-services-premium-section" id="donor-features">
            <div className="ds-premium-container">
                <div className="ds-premium-header">
                    <h1 className="ds-premium-title">Blood & Organ Donation</h1>
                    <p className="ds-premium-subtitle">Integrated donation services with advanced features.</p>
                </div>

                <div className="ds-premium-content">
                    {/* Visual Side Left */}
                    <div className="ds-visual-area">
                        <div className="ds-main-illustration-wrap">
                            <img src="/assets/about_illustration.png" alt="Medical Illustration" className="ds-glass-heart-img" />
                        </div>
                        
                        <div className="ds-features-grid">
                            <div className="ds-feature-card">
                                <div className="ds-feature-icon-wrap blood-red">
                                    <Droplet size={32} />
                                </div>
                                <div className="ds-feature-content">
                                    <h3>Blood Donation & "Household Hub"</h3>
                                    <p>Toggled availability, reliable profiles, and incoming request management.</p>
                                </div>
                            </div>

                            <div className="ds-feature-card">
                                <div className="ds-feature-icon-wrap message-blue">
                                    <MessageCircle size={32} />
                                </div>
                                <div className="ds-feature-content">
                                    <h3>Emergency Coordination & Chat</h3>
                                    <p>Real-time chat and emergency feeds tailored by location and blood type.</p>
                                </div>
                            </div>

                            <div className="ds-feature-card">
                                <div className="ds-feature-icon-wrap organ-rose">
                                    <Heart size={32} />
                                </div>
                                <div className="ds-feature-content">
                                    <h3>Advanced Organ Donation Registry</h3>
                                    <p>Multi-step pledge wizard and map-based registration process.</p>
                                </div>
                            </div>

                            <div className="ds-feature-card">
                                <div className="ds-feature-icon-wrap reward-gold">
                                    <Trophy size={32} />
                                </div>
                                <div className="ds-feature-content">
                                    <h3>Gamification & Rewards</h3>
                                    <p>Donor levels and reward points for encouraging continued participation.</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Mobile Mockup Area Right */}
                    <div className="ds-mockup-area">
                        <div className="ds-mobile-wrapper">
                            <img src="/assets/receiver_mobile_mockup.png" alt="Donor Interface Mockup" className="ds-mockup-img" />
                            <div className="ds-floating-badge ds-badge-badge">
                                <Star size={16} />
                                <span>Top Donor</span>
                            </div>
                            <div className="ds-floating-badge ds-request-badge">
                                <AlertCircle size={16} />
                                <span>New Request</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default DonorServicesSection;
