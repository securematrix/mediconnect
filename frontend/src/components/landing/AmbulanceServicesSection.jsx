import React from 'react';
import { Bell, Users, Calendar, CheckCircle2 } from 'lucide-react';
import '../../styles/AmbulanceServicesSection.css';

const AmbulanceServicesSection = () => {
    const features = [
        {
            icon: <Bell className="feature-icon-sos" />,
            title: "Instant SOS Alerts",
            desc: "Instant notifications and live mission workflows for emergencies."
        },
        {
            icon: <Users className="feature-icon-drivers" />,
            title: "Driver-Elder Connections",
            desc: "Primary responders for elderly patients with prioritized alerts."
        },
        {
            icon: <Calendar className="feature-icon-smart" />,
            title: "Smart Pre-Booking Scheduler",
            desc: "Pre-book non-emergency visits like checkups and treatments."
        }
    ];

    return (
        <section className="ambulance-services-premium-section" id="ambulance-features">
            <div className="ap-container">
                <div className="ap-grid">
                    {/* Content Column */}
                    <div className="ap-content-side">
                        <h1 className="ap-title">Ambulance Service</h1>
                        <p className="ap-subtitle">Real-time emergency response and dedicated elderly care</p>

                        <div className="ap-features-list">
                            {features.map((f, i) => (
                                <div className="ap-feature-item" key={i}>
                                    <div className="ap-feature-icon-wrapper">
                                        {f.icon}
                                    </div>
                                    <div className="ap-feature-text">
                                        <h3>{f.title}</h3>
                                        <p>{f.desc}</p>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="ap-footer-banner">
                            <CheckCircle2 size={20} className="ap-banner-check" />
                            <p>
                                Efficient coordination between patients, elderly users, and hospitals,
                                delivering fast and organized ambulance support.
                            </p>
                        </div>
                    </div>

                    {/* Visual Column */}
                    <div className="ap-visual-side">
                        <div className="ap-visual-wrapper">
                            <div className="ap-image-backdrop"></div>
                            <img
                                src="/assets/ambulance_details.png"
                                alt="Ambulance Service Preview"
                                className="ap-main-image"
                            />
                            {/* Decorative elements */}
                            <div className="ap-glass-element ap-glass-top"></div>
                            <div className="ap-glass-element ap-glass-bottom"></div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default AmbulanceServicesSection;
