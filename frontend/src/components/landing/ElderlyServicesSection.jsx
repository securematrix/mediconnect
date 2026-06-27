import React from 'react';
import { ShieldAlert, MapPin, Activity, Heart, History, Clock, Navigation, CheckCircle, ChevronRight } from 'lucide-react';
import '../../styles/ElderlyServicesSection.css';

const ElderlyServicesSection = () => {
    return (
        <section className="elder-services-premium-section" id="services">
            <div className="es-premium-container">
                <div className="es-premium-header">
                    <h1 className="es-premium-title">Elderly Safety Network</h1>
                    <p className="es-premium-subtitle">Reliable, rapid SOS emergency response for seniors.</p>
                </div>

                <div className="es-premium-content">
                    {/* Features Side */}
                    <div className="es-features-side">
                        <div className="es-feature-card es-card-red-pulse">
                            <div className="es-feature-icon-wrap">
                                <ShieldAlert size={30} />
                            </div>
                            <div className="es-feature-content">
                                <h3>3-Second "Panic Button" (SOS)</h3>
                                <p>Long-press button triggers district-wide alert in three seconds. Stay calm, help is coming.</p>
                            </div>
                        </div>

                        <div className="es-feature-card es-card-orange">
                            <div className="es-feature-icon-wrap">
                                <MapPin size={30} />
                            </div>
                            <div className="es-feature-content">
                                <h3>Automated GPS Life-Link</h3>
                                <p>Shares live GPS location each second after SOS for constant tracking by rescuers. Precise district map mapping.</p>
                            </div>
                        </div>

                        <div className="es-feature-card es-card-blue">
                            <div className="es-feature-icon-wrap">
                                <Activity size={30} />
                            </div>
                            <div className="es-feature-content">
                                <h3>Digital Medical Profile</h3>
                                <p>Shows rescuers chronic illnesses, allergies, and medications instantly at the alert site.</p>
                            </div>
                        </div>

                        <div className="es-bottom-grid">
                            <div className="es-small-card">
                                <Heart size={24} className="es-small-icon rose" />
                                <div className="es-small-text">
                                    <h3>Family Safety Network</h3>
                                    <p>Notifies listed family immediately after SOS alert.</p>
                                </div>
                            </div>
                            <div className="es-small-card">
                                <History size={24} className="es-small-icon slate" />
                                <div className="es-small-text">
                                    <h3>SOS Incident History</h3>
                                    <p>Keeps a full log of past SOS alerts for medical reviews.</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Visual Area Side */}
                    <div className="es-visual-area">
                        <div className="es-main-image-wrap">
                            <img src="/assets/hero_community.png" alt="Elderly Care" className="es-care-img" />
                            <div className="es-care-overlay"></div>
                            
                            {/* Floating SOS Interface Mockup */}
                            <div className="es-mockup-floating">
                                <div className="es-mockup-device">
                                    <div className="es-mockup-screen">
                                        <div className="es-mockup-sos-btn">SOS</div>
                                        <div className="es-mockup-alert-flow">
                                            <div className="es-mockup-flow-item active"><CheckCircle size={10} /> Volunteer Alerted</div>
                                            <div className="es-mockup-flow-item"><Clock size={10} /> Ambulance Sent</div>
                                            <div className="es-mockup-flow-item"><History size={10} /> Family Notified</div>
                                        </div>
                                    </div>
                                </div>
                                <div className="es-mockup-glow"></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default ElderlyServicesSection;
