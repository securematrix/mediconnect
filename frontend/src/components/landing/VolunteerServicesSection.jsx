import React from 'react';
import { Heart, BellRing, Clipboard, MessageCircle, ShieldCheck, MapPin, Users, Star, ChevronRight } from 'lucide-react';
import '../../styles/VolunteerServicesSection.css';

const VolunteerServicesSection = () => {
    return (
        <section className="volunteer-services-premium-section" id="volunteer-features">
            <div className="vs-premium-container">
                <div className="vs-premium-header">
                    <h1 className="vs-premium-title">Volunteer Role</h1>
                    <p className="vs-premium-subtitle">Dedicated elderly support and community healthcare.</p>
                </div>

                <div className="vs-premium-content">
                    {/* Features Side */}
                    <div className="vs-features-side">
                        <div className="vs-feature-card vs-card-rose">
                            <div className="vs-feature-icon-wrap">
                                <Heart size={28} />
                            </div>
                            <div className="vs-feature-content">
                                <h3>Elderly Surveillance</h3>
                                <p>Adopt up to 5 elderly users for patient monitoring. Access health profiles, IDs, and address details.</p>
                            </div>
                        </div>

                        <div className="vs-feature-card vs-card-orange">
                            <div className="vs-feature-icon-wrap">
                                <BellRing size={28} />
                            </div>
                            <div className="vs-feature-content">
                                <h3>Emergency SOS Handling</h3>
                                <p>Receive priority SOS alerts & complete rescue missions. Track active emergencies with a countdown bell.</p>
                            </div>
                        </div>

                        <div className="vs-feature-card vs-card-teal">
                            <div className="vs-feature-icon-wrap">
                                <Clipboard size={28} />
                            </div>
                            <div className="vs-feature-content">
                                <h3>Medical Fieldwork Logging</h3>
                                <p>Log area visits, medicine deliveries, and patient notes. Review detailed visit history in a searchable log.</p>
                            </div>
                        </div>

                        <div className="vs-feature-card vs-card-blue">
                            <div className="vs-feature-icon-wrap">
                                <MessageCircle size={28} />
                            </div>
                            <div className="vs-feature-content">
                                <h3>Integrated Messaging</h3>
                                <p>Chat panel for routine check-ins and immediate support directly with your assigned elders.</p>
                            </div>
                        </div>

                        <div className="vs-bottom-grid">
                            <div className="vs-small-card">
                                <ShieldCheck size={24} className="vs-small-icon blue" />
                                <div className="vs-small-text">
                                    <h3>Trusted Identity</h3>
                                    <p>Verified profiles with ID proof and community ratings.</p>
                                </div>
                            </div>
                            <div className="vs-small-card">
                                <MapPin size={24} className="vs-small-icon green" />
                                <div className="vs-small-text">
                                    <h3>Nearby Assignments</h3>
                                    <p>District-based assignments of verified nearby elders.</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Visual Area Side */}
                    <div className="vs-visual-area">
                        <div className="vs-main-image-wrap">
                            <img src="/assets/hero_community.png" alt="Volunteers in action" className="vs-action-img" />
                            <div className="vs-action-overlay"></div>
                            
                            {/* Floating Phone Mockup */}
                            <div className="vs-mockup-floating">
                                <img src="/assets/hospital_mobile_mockup.png" alt="Volunteer App Interface" className="vs-mockup-img" />
                                <div className="vs-mockup-glow"></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default VolunteerServicesSection;
