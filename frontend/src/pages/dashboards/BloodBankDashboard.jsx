import React, { useState, useEffect } from 'react';
import {
    Activity, ShieldAlert, Phone, MapPin, Droplets,
    CheckCircle, Clock, Search, History, Settings,
    TrendingUp, Plus, AlertTriangle, RefreshCcw
} from 'lucide-react';
import api from '../../services/api';
import Header from '../../components/landing/Header';
import Footer from '../../components/landing/Footer';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import '../../App.css';
import '../../styles/VolunteerDashboard.css';

const BloodBankDashboard = () => {
    const [inventory, setInventory] = useState([]);
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchData();
        const interval = setInterval(fetchData, 10000);
        return () => clearInterval(interval);
    }, []);

    const fetchData = async () => {
        try {
            const [invRes, histRes] = await Promise.all([
                api.get('/hospital/inventory/blood'),
                api.get('/hospital/inventory/history')
            ]);
            if (invRes.success) setInventory(invRes.data);
            if (histRes.success) setHistory(histRes.data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleAddStock = async () => {
        const group = prompt("Blood Group (e.g. A+):");
        if (!group) return;
        const qty = prompt("Units:");
        const exp = prompt("Expiry Date (YYYY-MM-DD):");
        try {
            const res = await api.post('/hospital/inventory/blood/add', {
                blood_group: group,
                quantity: qty,
                collection_date: new Date().toISOString(),
                expiry_date: new Date(exp).toISOString()
            });
            if (res.success) {
                alert(res.message);
                fetchData();
            }
        } catch (err) {
            alert("Failed to add stock");
        }
    };

    if (loading) return (
        <div className="flex-center h-screen bg-white">
            <div className="text-center">
                <div className="loading-spinner mx-auto mb-4"></div>
                <p className="text-gray-500 font-medium tracking-widest uppercase">Initializing Blood Bank Hub...</p>
            </div>
        </div>
    );

    return (
        <div className="volunteer-dashboard-container dashboard-mode">
            <Header />
            <div className="dashboard-hub-section pt-24 min-h-screen container mx-auto px-6 pb-20">
                <header className="mb-8 bg-white p-6 rounded-3xl shadow-sm border border-slate-100 flex flex-col md:flex-row justify-between items-center gap-6">
                    <div className="flex items-center gap-4">
                        <div className="p-4 bg-red-50 rounded-2xl">
                            <Droplets className="text-red-500" size={32} />
                        </div>
                        <div>
                            <h1 className="text-3xl font-black text-slate-800 tracking-tight">Blood Bank Command</h1>
                            <p className="text-gray-500 font-medium">Regional Inventory & Supply Chain Monitor</p>
                        </div>
                    </div>
                    <button className="nav-pill-btn flex items-center gap-2" onClick={handleAddStock}>
                        <Plus size={18} /> Add New Inventory
                    </button>
                </header>

                <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                    <div className="lg:col-span-3 space-y-8">
                        <section className="card">
                            <div className="flex justify-between items-center mb-6">
                                <h3 className="flex items-center gap-2 text-slate-700 font-bold">
                                    <Activity size={20} className="text-red-500" /> Live Inventory Monitor
                                </h3>
                                <div className="flex items-center gap-2 text-[10px] font-bold text-green-500 uppercase">
                                    <RefreshCcw size={12} className="animate-spin" /> Auto-syncing
                                </div>
                            </div>
                            <div className="table-container">
                                <table className="admin-table">
                                    <thead>
                                        <tr>
                                            <th>Group</th>
                                            <th>Quantity</th>
                                            <th>Expiry Status</th>
                                            <th>Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {inventory.map(item => (
                                            <tr key={item._id}>
                                                <td className="text-xl font-black text-red-600">{item.blood_group}</td>
                                                <td className="font-bold">{item.quantity} Units</td>
                                                <td>
                                                    <div className="flex items-center gap-2">
                                                        <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase ${item.alert_level === 'critical' ? 'bg-red-600 text-white animate-pulse' :
                                                                item.alert_level === 'warning' ? 'bg-orange-500 text-white' :
                                                                    'bg-green-500 text-white'
                                                            }`}>
                                                            {item.alert_level}
                                                        </span>
                                                        <span className="text-xs text-slate-500">{new Date(item.expiry_date).toLocaleDateString()}</span>
                                                    </div>
                                                </td>
                                                <td><span className={`status-badge ${item.status === 'Available' ? 'active' : 'disabled'}`}>{item.status}</span></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </section>

                        <section className="card">
                            <h3 className="mb-6 flex items-center gap-2"><TrendingUp className="text-blue-500" /> Supply Trends</h3>
                            <div className="h-[300px]">
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={inventory.slice(0, 8).map(i => ({ name: i.blood_group, qty: i.quantity }))}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                        <XAxis dataKey="name" />
                                        <YAxis />
                                        <Tooltip />
                                        <Area type="monotone" dataKey="qty" stroke="#ef4444" fill="#fee2e2" strokeWidth={3} />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        </section>
                    </div>

                    <div className="space-y-6">
                        <section className="card">
                            <h3 className="mb-4 text-sm font-bold flex items-center gap-2 text-slate-500"><History size={16} /> Audit Trail</h3>
                            <div className="space-y-4 max-h-[700px] overflow-y-auto pr-2">
                                {history.map((h, i) => (
                                    <div key={i} className="p-3 bg-slate-50 rounded-xl border border-slate-100 mb-2">
                                        <div className="text-[8px] font-black uppercase text-secondary mb-1">{h.action}</div>
                                        <div className="text-[11px] text-slate-700 leading-tight">{h.details}</div>
                                        <div className="text-[9px] text-gray-400 mt-2 font-mono">{new Date(h.timestamp).toLocaleString()}</div>
                                    </div>
                                ))}
                            </div>
                        </section>

                        <section className="card bg-slate-900 text-white border-0 shadow-xl overflow-hidden relative">
                            <div className="absolute -top-10 -right-10 w-32 h-32 bg-red-500/10 rounded-full blur-3xl"></div>
                            <h3 className="text-white mb-2 relative z-10 flex items-center gap-2"><AlertTriangle size={18} className="text-yellow-400" /> Quick Stats</h3>
                            <div className="space-y-4 mt-4 relative z-10">
                                <div className="p-3 bg-white/5 rounded-xl">
                                    <div className="text-[10px] text-gray-400 uppercase font-bold">Critical Shortage</div>
                                    <div className="text-lg font-bold text-red-400">O- Negative</div>
                                </div>
                                <div className="p-3 bg-white/5 rounded-xl">
                                    <div className="text-[10px] text-gray-400 uppercase font-bold">Near Expiry (7d)</div>
                                    <div className="text-lg font-bold text-yellow-400">24 Units</div>
                                </div>
                            </div>
                        </section>
                    </div>
                </div>
            </div>

        </div>
    );
};

export default BloodBankDashboard;

