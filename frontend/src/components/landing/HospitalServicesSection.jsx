import React from 'react';
import { Droplets, Heart, Activity, ShieldAlert, Tent, Search, Info, ChevronRight } from 'lucide-react';
import '../../styles/HospitalServicesSection.css';

const HospitalServicesSection = () => {
    return (
        <section className="hosp-services-premium-section" id="hospital-features">
            <div className="hosp-premium-container">
                <div className="hosp-premium-header">
                    <h1 className="hosp-premium-title">Hospital Command Hub</h1>
                    <p className="hosp-premium-subtitle">Strategic management of blood, organ, and emergency resources for Mediconnect.</p>
                </div>

                <div className="hosp-premium-content">
                    {/* Features Side */}
                    <div className="hosp-features-side">
                        <div className="hosp-feature-card premium-card-red">
                            <div className="hosp-feature-icon-wrap">
                                <Droplets size={28} />
                            </div>
                            <div className="hosp-feature-content">
                                <h3>Intelligent Blood Bank Management</h3>
                                <ul>
                                    <li>Monitor live inventory of blood categories</li>
                                    <li>Get alerts on critical or soon-to-expire blood stock</li>
                                    <li>Track blood usage trends with analytics.</li>
                                </ul>
                            </div>
                        </div>

                        <div className="hosp-feature-card premium-card-rose">
                            <div className="hosp-feature-icon-wrap">
                                <Heart size={28} />
                            </div>
                            <div className="hosp-feature-content">
                                <h3>Regional Organ Bank Registry</h3>
                                <ul>
                                    <li>Match pledged organs to transplant patients</li>
                                    <li>Process official organ requests from receivers</li>
                                </ul>
                            </div>
                        </div>

                        <div className="hosp-feature-card premium-card-blue">
                            <div className="hosp-feature-icon-wrap">
                                <Activity size={28} />
                            </div>
                            <div className="hosp-feature-content">
                                <h3>Peer-to-Peer Resource Sharing</h3>
                                <ul>
                                    <li>Share ventilators, oxygen and ICU equipment</li>
                                    <li>Loan requests to or from nearby hospitals.</li>
                                </ul>
                            </div>
                        </div>

                        <div className="hosp-feature-card premium-card-slate">
                            <div className="hosp-feature-icon-wrap">
                                <ShieldAlert size={28} />
                            </div>
                            <div className="hosp-feature-content">
                                <h3>Emergency Hub & Ambulance Dispatch</h3>
                                <ul>
                                    <li>See district alert map with active SOS cases</li>
                                    <li>Dispatch ambulances to emergency pickup.</li>
                                </ul>
                            </div>
                        </div>

                        {/* Smaller Grid Row for bottom features */}
                        <div className="hosp-small-grid">
                            <div className="hosp-small-card">
                                <div className="hosp-small-icon-wrap orange-icon">
                                    <Tent size={20} />
                                </div>
                                <div className="hosp-small-content">
                                    <h3>Organizing Community Camps</h3>
                                    <p>Create & list blood donation and organ pledge camps.</p>
                                </div>
                            </div>
                            <div className="hosp-small-card">
                                <div className="hosp-small-icon-wrap teal-icon">
                                    <Search size={20} />
                                </div>
                                <div className="hosp-small-content">
                                    <h3>Network Oversight</h3>
                                    <p>View directory of registered donors and receivers.</p>
                                    <p className="extra-detail">Monitor all recent district medical activities.</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Visual Side */}
                    <div className="hosp-visual-area">
                        <div className="hosp-main-image-wrap">
                            <img src="/assets/hospital_hub_bg.png" alt="Hospital Building" className="hosp-building-img" />
                            
                            {/* Floating Phone Mockup */}
                            <div className="hosp-mockup-floating">
                                <img src="/assets/hospital_mobile_mockup.png" alt="Hospital Mobile Interface" className="hosp-mockup-img" />
                                <div className="hosp-mockup-shadow"></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default HospitalServicesSection;
