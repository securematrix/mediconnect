import React, { useEffect, useState } from 'react';
import '../../styles/LandingPage.css';

const slides = [
    { id: 1, image: '/assets/hero_ambulance.png', headline: 'Rapid Emergency Response', sub: 'Saving lives with instant ambulance dispatch and hospital coordination.' },
    { id: 2, image: '/assets/hero_blood.png', headline: 'Life-Saving Blood Donations', sub: 'Connecting donors and receivers in real-time to bridge the gap.' },
    { id: 3, image: '/assets/hero_hospital.png', headline: 'Advanced Hospital Support', sub: 'Efficient ICU and resource management for critical care patients.' },
    { id: 4, image: '/assets/hero_community.png', headline: 'Community Rescue Network', sub: 'Empowering volunteers to make a difference in local emergencies.' },
];

const HeroSlider = () => {
    const [current, setCurrent] = useState(0);

    useEffect(() => {
        const interval = setInterval(() => {
            setCurrent(prev => (prev + 1) % slides.length);
        }, 5000);
        return () => clearInterval(interval);
    }, []);

    return (
        <section className="hero-slider">
            {slides.map((slide, idx) => (
                <div
                    key={slide.id}
                    className={`slide ${idx === current ? 'active' : ''}`}
                    style={{ backgroundImage: `url(${slide.image})` }}
                >
                    <div className="overlay" />
                    <div className="slide__content">
                        <h1>{slide.headline}</h1>
                        <p>{slide.sub}</p>
                    </div>
                </div>
            ))}
        </section>
    );
};

export default HeroSlider;
