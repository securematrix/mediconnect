import React, { useState, useEffect, useCallback, useRef } from 'react';
import { X, Send, Phone, MapPin, Droplets, FileText, User, ShieldCheck } from 'lucide-react';
import api from '../services/api';
import API_BASE_URL from '../config/api';

/**
 * BloodRequestChatPanel
 *
 * Props:
 *  - requestId   : string  - the blood_request _id
 *  - currentUser : object  - logged-in user from AuthContext
 *  - onClose     : fn      - close handler
 *
 * Uses the same vol-chat-* CSS classes as the Volunteer dashboard chat so
 * theming is identical. Fetches acceptor details and chat history via polling.
 */
const BloodRequestChatPanel = ({ requestId, currentUser, onClose }) => {
    const [acceptorData, setAcceptorData] = useState(null);
    const [loadingAcceptor, setLoadingAcceptor] = useState(true);
    const [messages, setMessages] = useState([]);
    const [text, setText] = useState('');
    const [loadingMsgs, setLoadingMsgs] = useState(true);
    const [viewingId, setViewingId] = useState(false);
    const bottomRef = useRef(null);
    const baseUrl = API_BASE_URL.replace('/api', '');

    // ── Fetch acceptor profile ────────────────────────────────────────────────
    useEffect(() => {
        const load = async () => {
            try {
                const res = await api.get(`/auth/blood-request/${requestId}/acceptor-details`);
                if (res.success) setAcceptorData(res.data);
            } catch (e) {
                console.error('Acceptor fetch error:', e);
            } finally {
                setLoadingAcceptor(false);
            }
        };
        load();
    }, [requestId]);

    // ── Fetch messages (poll every 5s) ────────────────────────────────────────
    const fetchMessages = useCallback(async () => {
        if (!acceptorData?.acceptor?.user_id) return;
        try {
            const res = await api.get(`/donor/chat/fetch/${acceptorData.acceptor.user_id}`);
            if (res.success) setMessages(res.data || []);
        } catch (e) {
            console.error('Chat fetch error:', e);
        } finally {
            setLoadingMsgs(false);
        }
    }, [acceptorData]);

    useEffect(() => {
        fetchMessages();
        const interval = setInterval(fetchMessages, 5000);
        return () => clearInterval(interval);
    }, [fetchMessages]);

    // Auto-scroll to bottom
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    // ── Send message ──────────────────────────────────────────────────────────
    const sendMessage = async () => {
        if (!text.trim() || !acceptorData?.acceptor?.user_id) return;
        try {
            const res = await api.post('/donor/chat/send', {
                to_user_id: acceptorData.acceptor.user_id,
                message: text.trim()
            });
            if (res.success) {
                setMessages(prev => [...prev, {
                    _id: res.message_id,
                    from_user_id: String(currentUser?._id || ''),
                    message: text.trim(),
                    created_at: new Date().toISOString(),
                    is_mine: true
                }]);
                setText('');
            }
        } catch (e) {
            console.error('Send error:', e);
        }
    };

    const acceptor = acceptorData?.acceptor;
    const avatarSrc = acceptor?.profile_photo ? `${baseUrl}/${acceptor.profile_photo}` : null;
    const idProofSrc = acceptor?.id_proof ? `${baseUrl}/${acceptor.id_proof}` : null;

    return (
        <div className="vol-chat-overlay" style={{ zIndex: 2000 }}>
            <div className="vol-chat-panel" style={{ width: 420, maxWidth: '95vw' }}>

                {/* ── Header ─────────────────────────────────────────────── */}
                <div className="vol-chat-header">
                    <div className="vol-chat-avatar">
                        {avatarSrc
                            ? <img src={avatarSrc} alt={acceptor?.name} />
                            : <User size={20} />
                        }
                    </div>
                    <div style={{ flex: 1 }}>
                        <div className="vol-chat-name">
                            {loadingAcceptor ? 'Loading...' : (acceptor?.name || 'Acceptor')}
                        </div>
                        <div className="vol-chat-sub" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            {acceptor?.type && (
                                <span style={{
                                    fontSize: '0.65rem', fontWeight: 800, padding: '1px 7px',
                                    borderRadius: 20, background: acceptor.type === 'Donor' ? '#d1fae5' : '#dbeafe',
                                    color: acceptor.type === 'Donor' ? '#065f46' : '#1e40af'
                                }}>
                                    {acceptor.type}
                                </span>
                            )}
                            {acceptor?.district && <span>{acceptor.district}</span>}
                        </div>
                    </div>
                    <button className="vol-chat-close" onClick={onClose}><X size={20} /></button>
                </div>

                {/* ── Acceptor details card ────────────────────────────── */}
                {acceptor && (
                    <div style={{
                        background: '#f8fafc', borderBottom: '1px solid #e8eef4',
                        padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 8
                    }}>
                        <div style={{ fontWeight: 700, fontSize: '0.8rem', color: '#475569', marginBottom: 4 }}>
                            Acceptor Details
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 16px' }}>
                            {/* Name */}
                            <div className="vol-detail-row" style={{ gridColumn: '1 / -1' }}>
                                <span className="vol-detail-label">
                                    <User size={12} style={{ display: 'inline', marginRight: 4 }} />
                                    Name
                                </span>
                                <span style={{ fontWeight: 600 }}>{acceptor.name}</span>
                            </div>
                            {/* Phone */}
                            {acceptor.phone && (
                                <div className="vol-detail-row">
                                    <span className="vol-detail-label">
                                        <Phone size={12} style={{ display: 'inline', marginRight: 4 }} />
                                        Phone
                                    </span>
                                    <a href={`tel:${acceptor.phone}`}
                                        className="vol-tel-link"
                                        style={{ fontSize: '0.82rem' }}>
                                        {acceptor.phone}
                                    </a>
                                </div>
                            )}
                            {/* Blood group (donors only) */}
                            {acceptor.blood_group && (
                                <div className="vol-detail-row">
                                    <span className="vol-detail-label">
                                        <Droplets size={12} style={{ display: 'inline', marginRight: 4, color: '#dc2626' }} />
                                        Blood
                                    </span>
                                    <span style={{ fontWeight: 700, color: '#dc2626' }}>{acceptor.blood_group}</span>
                                </div>
                            )}
                            {/* District */}
                            {acceptor.district && (
                                <div className="vol-detail-row">
                                    <span className="vol-detail-label">
                                        <MapPin size={12} style={{ display: 'inline', marginRight: 4 }} />
                                        District
                                    </span>
                                    <span>{acceptor.district}</span>
                                </div>
                            )}
                            {/* Address */}
                            {acceptor.address && (
                                <div className="vol-detail-row" style={{ gridColumn: '1 / -1' }}>
                                    <span className="vol-detail-label">Address</span>
                                    <span style={{ fontSize: '0.8rem', color: '#475569' }}>{acceptor.address}</span>
                                </div>
                            )}
                        </div>

                        {/* ID Proof (donors only) */}
                        {idProofSrc && (
                            <div style={{ marginTop: 6 }}>
                                <button
                                    className="vol-doc-link"
                                    onClick={() => setViewingId(!viewingId)}
                                    style={{ background: 'none', border: 'none', cursor: 'pointer' }}
                                >
                                    <ShieldCheck size={14} />
                                    {viewingId ? 'Hide ID Document' : 'View ID Document for Verification'}
                                </button>
                                {viewingId && (
                                    <div style={{ marginTop: 10, borderRadius: 10, overflow: 'hidden', border: '1.5px solid #e2e8f0' }}>
                                        <img
                                            src={idProofSrc}
                                            alt="ID Proof"
                                            style={{ width: '100%', display: 'block', maxHeight: 240, objectFit: 'contain', background: '#f1f5f9' }}
                                            onError={e => {
                                                e.target.style.display = 'none';
                                                e.target.nextSibling.style.display = 'block';
                                            }}
                                        />
                                        <a
                                            href={idProofSrc}
                                            target="_blank"
                                            rel="noreferrer"
                                            style={{ display: 'none', padding: '8px 12px', color: '#2563eb', fontWeight: 600, fontSize: '0.82rem', textDecoration: 'none' }}
                                        >
                                            <FileText size={13} style={{ display: 'inline', marginRight: 4 }} />
                                            Open Document
                                        </a>
                                    </div>
                                )}
                            </div>
                        )}
                        {/* Hospital: no personal ID proof - show a note */}
                        {acceptor.type === 'Hospital' && !idProofSrc && (
                            <div style={{ fontSize: '0.75rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 5 }}>
                                <ShieldCheck size={13} />
                                Hospital verified by MediConnect
                            </div>
                        )}
                    </div>
                )}

                {/* ── Chat messages ─────────────────────────────────────── */}
                <div className="vol-chat-messages">
                    {loadingMsgs ? (
                        <div className="vol-chat-loading">Loading messages...</div>
                    ) : messages.length === 0 ? (
                        <div className="vol-chat-empty">No messages yet. Start the conversation!</div>
                    ) : (
                        messages.map(m => {
                            const isMe = m.is_mine || String(m.from_user_id) === String(currentUser?._id);
                            return (
                                <div key={m._id} className={`vol-msg-row ${isMe ? 'vol-msg-me' : 'vol-msg-them'}`}>
                                    <div className="vol-msg-bubble">{m.message}</div>
                                    <div className="vol-msg-time">
                                        {m.created_at
                                            ? new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                                            : ''}
                                    </div>
                                </div>
                            );
                        })
                    )}
                    <div ref={bottomRef} />
                </div>

                {/* ── Input ─────────────────────────────────────────────── */}
                <div className="vol-chat-input-row">
                    <input
                        className="vol-chat-input"
                        placeholder="Type a message..."
                        value={text}
                        onChange={e => setText(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && sendMessage()}
                        disabled={!acceptor?.user_id}
                    />
                    <button className="vol-chat-send" onClick={sendMessage} disabled={!acceptor?.user_id}>
                        <Send size={18} />
                    </button>
                </div>
            </div>
        </div>
    );
};

export default BloodRequestChatPanel;
