import React from 'react';
import { Search, Heart, Car, MapPin, Users, Info, ChevronRight } from 'lucide-react';
import '../../styles/ReceiverServicesSection.css';

const ReceiverServicesSection = () => {
    return (
        <section className="receiver-services-premium-section" id="receiver-features">
            <div className="rs-background-hands">
                <img src="/assets/receiver_details_bg.png" alt="" className="rs-bg-image" />
            </div>

            <div className="rs-container">
                <div className="rs-header">
                    <h1 className="rs-title">Receiver Role</h1>
                    <p className="rs-subtitle">Find life-saving donors and medical help in real-time.</p>
                </div>

                <div className="rs-content-grid">
                    {/* Left Column: Cards */}
                    <div className="rs-cards-side">
                        {/* Main Feature Card */}
                        <div className="rs-main-card">
                            <div className="rs-card-icon-wrap blood-icon">
                                <Search size={32} />
                            </div>
                            <div className="rs-card-content">
                                <h3>Advanced Blood Search & Request</h3>
                                <p>Directly search and request blood from matched donors.</p>
                                <div className="rs-emergency-badge">
                                    <Info size={14} />
                                    <span>Emergency broadcasts to all available donors in your district.</span>
                                </div>
                            </div>
                        </div>

                        {/* Secondary Cards Grid */}
                        <div className="rs-sub-cards-grid">
                            <div className="rs-sub-card">
                                <div className="rs-card-icon-wrap organ-icon">
                                    <Heart size={24} />
                                </div>
                                <div className="rs-card-content">
                                    <h3>Organ Bank & Hospital Inquiry</h3>
                                    <p>Search and inquire hospitals for available organ pledges.</p>
                                    <span className="rs-feature-detail">Detailed medical case submission with urgency levels.</span>
                                </div>
                            </div>

                            <div className="rs-sub-card">
                                <div className="rs-card-icon-wrap amb-icon">
                                    <Car size={24} />
                                </div>
                                <div className="rs-card-content">
                                    <h3>Professional Ambulance Pre-booking</h3>
                                    <p>Map-based ambulance booking for urgent and routine medical trips.</p>
                                </div>
                            </div>

                            <div className="rs-sub-card">
                                <div className="rs-card-icon-wrap camp-icon">
                                    <MapPin size={24} />
                                </div>
                                <div className="rs-card-content">
                                    <h3>Donation Camps & Bookmarking</h3>
                                    <p>Discover nearby blood donation camps organized by hospitals.</p>
                                </div>
                            </div>

                            <div className="rs-sub-card">
                                <div className="rs-card-icon-wrap profile-icon">
                                    <Users size={24} />
                                </div>
                                <div className="rs-card-content">
                                    <h3>Dual-Role Participation Sub-Profiles</h3>
                                    <p>Manage dependents and register them as donors with sub-profiles.</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right Column: Visual Mockup */}
                    <div className="rs-visual-side">
                        <div className="rs-mockup-wrapper">
                            <img
                                src="/assets/receiver_mobile_mockup.png"
                                alt="Receiver Mobile Interface"
                                className="rs-mockup-image"
                            />
                            {/* Decorative Glow */}
                            <div className="rs-glow-pulse"></div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default ReceiverServicesSection;
