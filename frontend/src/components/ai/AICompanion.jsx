import React, { useState, useRef, useEffect } from 'react';
import { MessageCircle, Send, X, Bot, AlertTriangle, User } from 'lucide-react';
import api from '../../services/api';
import '../../styles/AICompanion.css';

const AICompanion = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [message, setMessage] = useState('');
    const [chat, setChat] = useState([
        { role: 'assistant', text: "Hello! I'm your MediConnect AI Companion. How are you feeling today?" }
    ]);
    const [loading, setLoading] = useState(false);
    const scrollRef = useRef(null);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [chat]);

    const handleSend = async (e) => {
        e.preventDefault();
        if (!message.trim() || loading) return;

        const userMsg = message.trim();
        setMessage('');
        setChat(prev => [...prev, { role: 'user', text: userMsg }]);
        setLoading(true);

        try {
            const res = await api.post('/ai/consult', { message: userMsg });
            if (res.success) {
                setChat(prev => [...prev, { role: 'assistant', text: res.reply }]);
            } else {
                setChat(prev => [...prev, { role: 'assistant', text: res.message || "I'm having a little trouble thinking. Please try again." }]);
            }
        } catch (err) {
            console.error("AI Error:", err);
            const errorMsg = err.response?.data?.message || "I'm sorry, I'm having trouble connecting to my brain right now. Please check your internet or try again later!";
            setChat(prev => [...prev, { role: 'assistant', text: errorMsg }]);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="ai-companion-wrapper">
            {/* Toggle Button */}
            <button 
                className={`ai-toggle-btn ${isOpen ? 'active' : ''}`}
                onClick={() => setIsOpen(!isOpen)}
                title="Talk to AI"
            >
                {isOpen ? <X size={24} /> : <Bot size={28} />}
                {!isOpen && <span className="ai-pulse">1</span>}
            </button>

            {/* Chat Window */}
            {isOpen && (
                <div className="ai-chat-window">
                    <div className="ai-chat-header">
                        <div className="ai-header-info">
                            <div className="ai-bot-avatar">
                                <Bot size={20} />
                            </div>
                            <div>
                                <h3>Health Companion</h3>
                                <span className="ai-online-status">● Online</span>
                            </div>
                        </div>
                        <button onClick={() => setIsOpen(false)} className="ai-close-btn" title="Close Chat">
                            <X size={20} />
                        </button>
                    </div>

                    <div className="ai-chat-disclaimer">
                        <AlertTriangle size={12} />
                        AI Assistant. In emergencies, use the SOS button.
                    </div>

                    <div className="ai-chat-messages" ref={scrollRef}>
                        {chat.map((m, i) => (
                            <div key={i} className={`ai-message ${m.role}`}>
                                <div className="ai-message-icon">
                                    {m.role === 'assistant' ? <Bot size={14} /> : <User size={14} />}
                                </div>
                                <div className="ai-message-bubble">
                                    {m.text}
                                </div>
                            </div>
                        ))}
                        {loading && (
                            <div className="ai-message assistant">
                                <div className="ai-message-bubble ai-typing-indicator">
                                    <span>.</span><span>.</span><span>.</span>
                                </div>
                            </div>
                        )}
                    </div>

                    <form className="ai-chat-input" onSubmit={handleSend}>
                        <input 
                            type="text" 
                            placeholder="Type your message..." 
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                        />
                        <button type="submit" disabled={loading || !message.trim()}>
                            <Send size={18} />
                        </button>
                    </form>
                </div>
            )}
        </div>
    );
};

export default AICompanion;
