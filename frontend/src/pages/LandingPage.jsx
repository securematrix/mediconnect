import React, { useEffect } from 'react';
import Header from '../components/landing/Header';
import HeroSlider from '../components/landing/HeroSlider';
import AboutSection from '../components/landing/AboutSection';
import ServicesSection from '../components/landing/ServicesSection';
import ContentSection from '../components/landing/ContentSection';
import SignupRoles from '../components/landing/SignupRoles';
import ContactSection from '../components/landing/ContactSection';
import Footer from '../components/landing/Footer';
import '../styles/LandingPage.css';

const LandingPage = () => {
    useEffect(() => {
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('animate-section');
                    }
                });
            },
            { threshold: 0.1 }
        );

        const sections = document.querySelectorAll('section');
        sections.forEach((section) => observer.observe(section));

        return () => {
            sections.forEach((section) => observer.unobserve(section));
        };
    }, []);

    return (
        <div className="landing-page">
            <Header />
            <HeroSlider />
            <AboutSection />
            <ServicesSection />
            <ContentSection />
            <SignupRoles />
            <ContactSection />
            <Footer />
        </div>
    );
};

export default LandingPage;
