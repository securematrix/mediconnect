import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import '../../styles/LandingPage.css';

const Header = () => {
    const { user, logout } = useAuth();
    const [scrolled, setScrolled] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const location = useLocation();
    const navigate = useNavigate();

    const dashboardPaths = ['/donor', '/receiver', '/hospital', '/ambulance', '/elderly', '/volunteer'];

    // Robust check: Root path or any path starting with a dashboard prefix (case-insensitive)
    const lowerPath = location.pathname.toLowerCase();
    const isLanding = lowerPath === '/' || dashboardPaths.some(path => lowerPath.startsWith(path));

    useEffect(() => {
        const handleScroll = () => {
            // Use loose check for dashboard hash to ensure landing mode works
            if (isLanding && location.hash !== '#dashboard') {
                setScrolled(window.scrollY > 50);
            } else {
                setScrolled(true);
            }
        };

        handleScroll();
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, [isLanding, location.hash]);

    // Handle smooth scroll to top when switching to dashboard view
    useEffect(() => {
        if (location.hash === '#dashboard') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }, [location.hash]);

    const scrollToSection = (id) => {
        if (!isLanding) {
            navigate('/');
            setTimeout(() => {
                const element = document.getElementById(id);
                if (element) {
                    const offset = 80;
                    const bodyRect = document.body.getBoundingClientRect().top;
                    const elementRect = element.getBoundingClientRect().top;
                    const elementPosition = elementRect - bodyRect;
                    const offsetPosition = elementPosition - offset;

                    window.scrollTo({
                        top: offsetPosition,
                        behavior: 'smooth'
                    });
                }
            }, 100);
        } else {
            const element = document.getElementById(id);
            if (element) {
                const offset = 80;
                const bodyRect = document.body.getBoundingClientRect().top;
                const elementRect = element.getBoundingClientRect().top;
                const elementPosition = elementRect - bodyRect;
                const offsetPosition = elementPosition - offset;

                window.scrollTo({
                    top: offsetPosition,
                    behavior: 'smooth'
                });
            }
        }
        setMenuOpen(false);
    };

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    return (
        <header className={`header ${scrolled || !isLanding ? 'scrolled' : ''}`}>
            <div className="header__container">
                <div className="logo">
                    <Link to="/" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <img src="/assets/logo.png" alt="MediConnect" style={{ height: '40px', objectFit: 'contain' }} />
                        <h2 className="logo__text">MediConnect</h2>
                    </Link>
                </div>

                <nav className={`nav ${menuOpen ? 'open' : ''}`}>
                    <ul className="nav__list">
                        <li>
                            <Link
                                to="/"
                                onClick={(e) => {
                                    if (isLanding) {
                                        e.preventDefault();
                                        if (location.hash === '#dashboard') {
                                            navigate(location.pathname);
                                        }
                                        window.scrollTo({ top: 0, behavior: 'smooth' });
                                    }
                                }}
                            >
                                Home
                            </Link>
                        </li>
                        <li><a href="#about" onClick={(e) => {
                            e.preventDefault();
                            if (location.hash === '#dashboard') {
                                navigate(location.pathname);
                                setTimeout(() => scrollToSection('about'), 100);
                            } else {
                                scrollToSection('about');
                            }
                        }}>About</a></li>
                        <li><a href="#services" onClick={(e) => {
                            e.preventDefault();
                            if (location.hash === '#dashboard') {
                                navigate(location.pathname);
                                setTimeout(() => scrollToSection('services'), 100);
                            } else {
                                scrollToSection('services');
                            }
                        }}>Services</a></li>
                        <li><a href="#contact" onClick={(e) => {
                            e.preventDefault();
                            if (location.hash === '#dashboard') {
                                navigate(location.pathname);
                                setTimeout(() => scrollToSection('contact'), 100);
                            } else {
                                scrollToSection('contact');
                            }
                        }}>Contact</a></li>

                        {user ? (
                            <>
                                <li>
                                    <Link to={`/${user.role ? user.role.toLowerCase().replace(' ', '') : 'admin'}#dashboard`} className="nav-pill-btn">
                                        Dashboard
                                    </Link>
                                </li>
                                <li className="user-profile-section">
                                    <div className="user-profile-display">
                                        <div className="user-avatar">
                                            {user.profile_photo ? (
                                                <img
                                                    src={user.profile_photo.startsWith('http')
                                                        ? user.profile_photo
                                                        : `http://localhost:5000/${user.profile_photo}`
                                                    }
                                                    alt={user.full_name || 'User'}
                                                    className="user-avatar-img"
                                                />
                                            ) : (
                                                <div className="user-avatar-initials">
                                                    {user.full_name
                                                        ? user.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
                                                        : user.email ? user.email[0].toUpperCase() : 'U'
                                                    }
                                                </div>
                                            )}
                                        </div>
                                        <span className="user-name-display">{user.full_name || user.email || 'User'}</span>
                                    </div>
                                </li>
                                <li><button className="nav-pill-btn logout-btn" onClick={handleLogout}>Logout</button></li>
                            </>
                        ) : (
                            <>
                                <li className="dropdown">
                                    <button className="nav-pill-btn signup-btn dropdown__toggle">Sign Up</button>
                                    <ul className="dropdown__menu">
                                        <li><Link to="/signup/donor">Donor</Link></li>
                                        <li><Link to="/signup/receiver">Receiver</Link></li>
                                        <li><Link to="/signup/volunteer">Volunteer</Link></li>
                                        <li><Link to="/signup/elderly">Elderly User</Link></li>
                                        <li><Link to="/signup/hospital">Hospital</Link></li>
                                        <li><Link to="/signup/ambulance">Ambulance driver</Link></li>
                                    </ul>
                                </li>
                                <li><Link to="/login" className="nav-pill-btn login-btn">Login</Link></li>
                            </>
                        )}
                    </ul>
                </nav>

                <button className={`hamburger ${menuOpen ? 'open' : ''}`} onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu">
                    <span className="hamburger__line"></span>
                    <span className="hamburger__line"></span>
                    <span className="hamburger__line"></span>
                </button>
            </div>
        </header>
    );
};

export default Header;
