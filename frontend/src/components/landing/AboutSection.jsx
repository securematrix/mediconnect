import React from 'react';
import '../../styles/LandingPage.css';

const AboutSection = () => {
    return (
        <section className="about-section" id="about">
            <div className="about-section__container">
                <div className="about-section__image">
                    <img src="/assets/about_illustration.png" alt="About MediConnect" />
                </div>
                <div className="about-section__content">
                    <h2>Saving Lives Through Technology</h2>
                    <p>
                        MediConnect is a comprehensive emergency response ecosystem that bridges the gap between healthcare providers and those in need.
                        We leverage advanced location-based services to ensure that help is always just a click away.
                    </p>
                    <p>
                        From blood donation management to real-time ambulance dispatch, our platform is designed to handle critical situations with speed, security, and trust.
                        Whether you are a donor, a patient, or a healthcare professional, MediConnect empowers you to make an impact when it matters most.
                    </p>
                </div>
            </div>
        </section>
    );
};

export default AboutSection;
