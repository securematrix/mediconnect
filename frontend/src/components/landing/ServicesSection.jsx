import React from 'react';
import '../../styles/LandingPage.css';

const services = [
    { id: 1, icon: '🩸', title: 'Blood Donation Management', desc: 'Secure real-time matching for urgent blood requirements.' },
    { id: 2, icon: '🚑', title: 'Emergency Ambulance Services', desc: 'Instant dispatch with live tracking and hospital coordination.' },
    { id: 3, icon: '🏥', title: 'Hospital & ICU Coordination', desc: 'Centralized resource management for critical care patients.' },
    { id: 4, icon: '🆘', title: 'Elderly SOS System', desc: 'One-touch emergency alerts for seniors connecting to help.' },
    { id: 5, icon: '🤝', title: 'Volunteer Emergency Response', desc: 'Mobilizing community volunteers for localized assistance.' },
    { id: 6, icon: '🫀', title: 'Organ Donation Support', desc: 'Life-saving network for organ request and coordination.' },
];

const ServicesSection = () => {
    return (
        <section id="services" className="services-neon-section">
            <div className="neon-bg-overlay"></div>

            <div className="services-container">
                <div className="services-grid-layout">
                    {/* Top Row */}
                    <div className="grid-item">
                        <ServiceCard data={services[0]} />
                    </div>
                    <div className="grid-item central-top">
                        <ServiceCard data={services[1]} />
                    </div>
                    <div className="grid-item">
                        <ServiceCard data={services[2]} />
                    </div>

                    {/* Middle Row */}
                    <div className="grid-item central-hub-top">
                        {/* Spacing or small detail */}
                    </div>
                    <div className="grid-item central-hub">
                        <div className="services-central-card">
                            <div className="central-content">
                                <h2>Our Services</h2>
                                <p>Smart, Connected, Life-Saving Systems</p>
                            </div>
                            <div className="pulse-ring"></div>
                            <div className="pulse-ring delay-1"></div>
                        </div>
                    </div>
                    <div className="grid-item central-hub-bottom">
                        {/* Spacing or small detail */}
                    </div>

                    {/* Bottom Row */}
                    <div className="grid-item">
                        <ServiceCard data={services[3]} />
                    </div>
                    <div className="grid-item central-bottom">
                        <ServiceCard data={services[4]} />
                    </div>
                    <div className="grid-item">
                        <ServiceCard data={services[5]} />
                    </div>
                </div>
            </div>
        </section>
    );
};

const ServiceCard = ({ data }) => (
    <div className="service-card-node">
        <div className="service-card-neon">
            <div className="card-glass"></div>
            <i className="service-icon-neon">{data.icon}</i>
            <h3>{data.title}</h3>
            <p>{data.desc}</p>
            <div className="card-glow"></div>
        </div>
    </div>
);

export default ServicesSection;
