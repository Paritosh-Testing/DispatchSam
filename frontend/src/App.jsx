import { useState, useEffect } from 'react';
import { 
  Phone, 
  PhoneCall, 
  Calendar, 
  Users, 
  Settings, 
  Activity, 
  AlertTriangle, 
  CheckCircle, 
  Clock, 
  Send,
  User,
  MapPin,
  RefreshCw,
  Sparkles,
  Sun,
  Moon,
  Menu,
  X
} from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

function App() {
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'dark');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('calls');

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);
  const [settings, setSettings] = useState({
    business_name: 'Apex Plumbing & HVAC',
    welcome_greeting: 'Thank you for calling Apex Plumbing and HVAC. This is Sam, your virtual receptionist...',
    fallback_greeting: 'I can certainly help you with that...',
    on_call_alert_simulation: 'true'
  });
  const [callLogs, setCallLogs] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Simulation State
  const [isSimulatingCall, setIsSimulatingCall] = useState(false);
  const [simulationMessages, setSimulationMessages] = useState([]);
  const [simulationInput, setSimulationInput] = useState('');
  const [simStep, setSimStep] = useState(0);
  const [simCallerName, setSimCallerName] = useState('');
  const [simCallerPhone, setSimCallerPhone] = useState('');
  const [simCallerAddress, setSimCallerAddress] = useState('');
  const [simCategory, setSimCategory] = useState('Standard');
  const [simulationSessionId, setSimulationSessionId] = useState(null);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      // Fetch settings
      const settingsRes = await fetch(`${API_BASE}/settings`).catch(() => null);
      if (settingsRes && settingsRes.ok) {
        const data = await settingsRes.json();
        if (data.success && data.settings) {
          setSettings(data.settings);
        }
      }

      // Fetch call logs
      const callsRes = await fetch(`${API_BASE}/calls`).catch(() => null);
      if (callsRes && callsRes.ok) {
        const data = await callsRes.json();
        if (data.success && data.callLogs) {
          setCallLogs(data.callLogs);
        }
      }

      // Fetch technicians
      const techsRes = await fetch(`${API_BASE}/technicians`).catch(() => null);
      if (techsRes && techsRes.ok) {
        const data = await techsRes.json();
        if (data.success && data.technicians) {
          setTechnicians(data.technicians);
        }
      }

      // Fetch appointments
      const apptsRes = await fetch(`${API_BASE}/appointments`).catch(() => null);
      if (apptsRes && apptsRes.ok) {
        const data = await apptsRes.json();
        if (data.success && data.appointments) {
          setAppointments(data.appointments);
        }
      }
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
      setError('Could not sync with the backend server. Running in fallback mode.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

    // Set up real-time WebSocket connection
    let ws;
    let reconnectTimeout;

    const connectWebSocket = () => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      ws = new WebSocket(wsUrl);

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'CALL_LOG_UPDATE') {
            console.log('Real-time call log update received:', data.callLog);
            // Update call logs list dynamically
            setCallLogs(prev => {
              const exists = prev.some(log => log.id === data.callLog.id);
              if (exists) {
                return prev.map(log => log.id === data.callLog.id ? data.callLog : log);
              }
              return [data.callLog, ...prev];
            });
            // Also refresh other state variables in background
            fetchData();
          }
        } catch (err) {
          console.error('Error parsing WebSocket message:', err);
        }
      };

      ws.onopen = () => {
        console.log('Connected to real-time updates WebSocket');
      };

      ws.onclose = () => {
        console.log('Real-time updates WebSocket disconnected. Reconnecting...');
        reconnectTimeout = setTimeout(connectWebSocket, 3000);
      };

      ws.onerror = (err) => {
        console.error('WebSocket error:', err);
        ws.close();
      };
    };

    connectWebSocket();

    return () => {
      if (ws) {
        ws.onclose = null; // Prevent reconnect on intentional unmount
        ws.close();
      }
      if (reconnectTimeout) {
        clearTimeout(reconnectTimeout);
      }
    };
  }, []);

  // Simulation State Handling
  const handleStartSimulation = async () => {
    setIsSimulatingCall(true);
    setSimStep(1);
    
    // Generate a unique session ID
    const sessionId = 'call-' + Math.random().toString(36).substring(2, 11);
    setSimulationSessionId(sessionId);

    setSimulationMessages([
      { sender: 'sam', text: 'Connecting call...' }
    ]);

    try {
      const res = await fetch(`${API_BASE}/calls/converse`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, message: '__START__' })
      });
      const data = await res.json();
      if (data.success) {
        setSimulationMessages([
          { sender: 'sam', text: data.reply }
        ]);
        if (data.session) {
          setSimCategory(data.session.category || 'Unknown');
        }
      } else {
        setSimulationMessages([
          { sender: 'sam', text: settings.welcome_greeting || 'Thank you for calling. This is Sam, how can I help you today?' }
        ]);
      }
    } catch (err) {
      console.error('Error starting conversation:', err);
      setSimulationMessages([
        { sender: 'sam', text: settings.welcome_greeting || 'Thank you for calling. This is Sam, how can I help you today?' }
      ]);
    }
  };

  const handleEndSimulation = () => {
    setIsSimulatingCall(false);
    
    // Reset fields
    setSimulationMessages([]);
    setSimulationInput('');
    setSimCallerName('');
    setSimCallerPhone('');
    setSimCallerAddress('');
    setSimCategory('Standard');
    setSimStep(0);
    setSimulationSessionId(null);
    
    // Refresh dashboard to display newly created log/booking
    fetchData();
  };

  const handleSendSimMessage = async (e) => {
    e.preventDefault();
    if (!simulationInput.trim()) return;

    const userText = simulationInput;
    const updatedMsgs = [...simulationMessages, { sender: 'user', text: userText }];
    setSimulationMessages(updatedMsgs);
    setSimulationInput('');

    try {
      const res = await fetch(`${API_BASE}/calls/converse`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: simulationSessionId, message: userText })
      });
      const data = await res.json();
      if (data.success) {
        setSimulationMessages(prev => [...prev, { sender: 'sam', text: data.reply }]);
        
        // Sync local stats with backend session
        if (data.session) {
          setSimCallerName(data.session.caller_name || '');
          setSimCallerPhone(data.session.callback_number || '');
          setSimCallerAddress(data.session.service_address || '');
          setSimCategory(data.session.category || 'Standard');
          if (data.session.state === 'CLOSE') {
            setSimStep(5); // Concluded state
          } else {
            setSimStep(prev => prev + 1);
          }
        }
      } else {
        setSimulationMessages(prev => [...prev, { sender: 'sam', text: 'Sorry, something went wrong on the server.' }]);
      }
    } catch (err) {
      console.error('Error sending message:', err);
      setSimulationMessages(prev => [...prev, { sender: 'sam', text: 'Error communicating with the backend engine.' }]);
    }
  };

  return (
    <div className={`min-h-screen ${theme === 'dark' ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'} flex flex-col font-sans transition-colors duration-300`}>
      {/* Top Navigation Bar */}
      <header className={`border-b ${theme === 'dark' ? 'border-slate-800 bg-slate-900/50' : 'border-slate-200 bg-white/50'} backdrop-blur px-4 md:px-6 py-4 flex justify-between items-center sticky top-0 z-40`}>
        <div className="flex items-center space-x-2 md:space-x-3">
          <button 
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className={`p-2 md:hidden ${theme === 'dark' ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'}`}
          >
            {isSidebarOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
          <div className="bg-blue-600 p-2 rounded-lg text-white shadow-lg shadow-blue-500/20">
            <Sparkles className="h-5 w-5 md:h-6 md:w-6" />
          </div>
          <div className="hidden sm:block">
            <h1 className="text-lg md:text-xl font-bold tracking-tight">{settings.business_name}</h1>
            <p className={`text-[10px] md:text-xs ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}`}>AI Receptionist Sam • Live Dashboard</p>
          </div>
        </div>

        <div className="flex items-center space-x-2 md:space-x-4">
          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className={`p-2 ${theme === 'dark' ? 'text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 border-slate-700' : 'text-slate-500 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 border-slate-200'} border rounded-lg transition`}
            title="Toggle Theme"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          {error && (
            <span className={`text-[10px] md:text-xs ${theme === 'dark' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' : 'bg-amber-500/10 text-amber-600 border-amber-500/20'} border px-2 md:px-3 py-1.5 rounded-full flex items-center gap-1`}>
              <AlertTriangle className="h-3 md:h-3.5 w-3 md:w-3.5" /> <span className="hidden xs:inline">Demo Mode</span>
            </span>
          )}
          <button 
            onClick={fetchData} 
            className={`p-2 ${theme === 'dark' ? 'text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 border-slate-700' : 'text-slate-500 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 border-slate-200'} border rounded-lg transition`}
            title="Refresh Data"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
          <div className={`flex items-center space-x-2 ${theme === 'dark' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600'} border px-2 md:px-3.5 py-1.5 rounded-full text-[10px] md:text-xs font-semibold`}>
            <Activity className="h-3 md:h-3.5 w-3 md:w-3.5 animate-pulse" /> <span className="hidden xs:inline">Active Line</span>
          </div>
        </div>
      </header>

      {/* Main Content Layout */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Mobile Sidebar Overlay */}
        {isSidebarOpen && (
          <div 
            className="fixed inset-0 bg-black/50 z-20 md:hidden backdrop-blur-sm transition-opacity"
            onClick={() => setIsSidebarOpen(false)}
          />
        )}

        {/* Sidebar */}
        <nav className={`${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0 fixed md:relative z-30 w-64 h-full border-r ${theme === 'dark' ? 'border-slate-800 bg-slate-950/80 md:bg-slate-900/20' : 'border-slate-200 bg-white/80 md:bg-slate-900/5'} p-4 space-y-2 transition-transform duration-300 ease-in-out backdrop-blur-md md:backdrop-blur-none shadow-xl md:shadow-none`}>
          <button
            onClick={() => { setActiveTab('calls'); setIsSidebarOpen(false); }}
            className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-sm font-medium transition ${
              activeTab === 'calls' 
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/15' 
                : `${theme === 'dark' ? 'text-slate-400 hover:text-white hover:bg-slate-800' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200'}`
            }`}
          >
            <PhoneCall className="h-4 w-4" />
            <span>Call Logs</span>
            <span className={`ml-auto ${theme === 'dark' ? 'bg-slate-850 text-slate-300' : 'bg-slate-200 text-slate-600'} text-xs px-2 py-0.5 rounded-md`}>
              {callLogs.length}
            </span>
          </button>

          <button
            onClick={() => { setActiveTab('appointments'); setIsSidebarOpen(false); }}
            className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-sm font-medium transition ${
              activeTab === 'appointments' 
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/15' 
                : `${theme === 'dark' ? 'text-slate-400 hover:text-white hover:bg-slate-800' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200'}`
            }`}
          >
            <Calendar className="h-4 w-4" />
            <span>Calendar Bookings</span>
            <span className={`ml-auto ${theme === 'dark' ? 'bg-slate-850 text-slate-300' : 'bg-slate-200 text-slate-600'} text-xs px-2 py-0.5 rounded-md`}>
              {appointments.length}
            </span>
          </button>

          <button
            onClick={() => { setActiveTab('technicians'); setIsSidebarOpen(false); }}
            className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-sm font-medium transition ${
              activeTab === 'technicians' 
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/15' 
                : `${theme === 'dark' ? 'text-slate-400 hover:text-white hover:bg-slate-800' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200'}`
            }`}
          >
            <Users className="h-4 w-4" />
            <span>On-Call Techs</span>
          </button>

          <button
            onClick={() => { setActiveTab('settings'); setIsSidebarOpen(false); }}
            className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-sm font-medium transition ${
              activeTab === 'settings' 
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/15' 
                : `${theme === 'dark' ? 'text-slate-400 hover:text-white hover:bg-slate-800' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200'}`
            }`}
          >
            <Settings className="h-4 w-4" />
            <span>Live Settings</span>
          </button>

          <div className="pt-8 px-4">
            <div className={`${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200'} border rounded-xl p-4`}>
              <h3 className={`text-xs font-semibold ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'} uppercase tracking-wider mb-2`}>Simulate Calls</h3>
              <p className={`text-xs ${theme === 'dark' ? 'text-slate-500' : 'text-slate-500'} mb-4`}>Launch a live conversational simulation with Sam to test booking logic.</p>
              <button 
                onClick={handleStartSimulation}
                disabled={isSimulatingCall}
                className={`${theme === 'dark' ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700' : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'} w-full border text-xs py-2 px-3 rounded-lg font-medium transition flex items-center justify-center gap-2 disabled:opacity-50`}
              >
                <Phone className="h-3.5 w-3.5 text-blue-400" /> Test Call Sam
              </button>
            </div>
          </div>
        </nav>

        {/* Dynamic Content Panel */}
        <main className={`flex-1 p-4 md:p-6 overflow-y-auto ${theme === 'dark' ? 'bg-slate-950' : 'bg-white'}`}>
          {error && (
            <div className={`mb-6 p-4 rounded-2xl border flex items-center justify-between ${theme === 'dark' ? 'bg-amber-500/5 border-amber-500/20 text-amber-200' : 'bg-amber-50 border-amber-200 text-amber-800'}`}>
              <div className="flex items-center gap-3">
                <AlertTriangle className="h-5 w-5 text-amber-500" />
                <div>
                  <p className="text-sm font-semibold">Connectivity Issue</p>
                  <p className="text-xs opacity-80">{error}</p>
                </div>
              </div>
              <button 
                onClick={fetchData}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${theme === 'dark' ? 'bg-amber-500/20 hover:bg-amber-500/30' : 'bg-amber-100 hover:bg-amber-200'}`}
              >
                Retry Connection
              </button>
            </div>
          )}

          {loading ? (
            <div className="h-64 flex flex-col justify-center items-center space-y-3">
              <RefreshCw className="h-8 w-8 text-blue-500 animate-spin" />
              <p className="text-sm text-slate-400">Syncing with database...</p>
            </div>
          ) : (
            <>
              {/* TAB: CALL LOGS */}
              {activeTab === 'calls' && (
                <div className="space-y-6">
                  <div className="flex justify-between items-center">
                    <div>
                      <h2 className={`text-2xl font-bold tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Call Reception Logs</h2>
                      <p className={`text-sm ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}`}>Real-time recording and transcription of incoming voice calls.</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4">
                    {callLogs.length === 0 ? (
                      <div className={`text-center py-12 ${theme === 'dark' ? 'bg-slate-900/30 border-slate-800' : 'bg-slate-100 border-slate-200'} border rounded-2xl`}>
                        <PhoneCall className="h-10 w-10 text-slate-400 mx-auto mb-3" />
                        <h3 className={`font-semibold ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>No calls received yet</h3>
                        <p className="text-xs text-slate-500 mt-1">Use the "Test Call Sam" tool on the left to simulate a receptionist call.</p>
                      </div>
                    ) : (
                      callLogs.map((log) => (
                        <div key={log.id} className={`${theme === 'dark' ? 'bg-slate-900/40 border-slate-800 hover:border-slate-700' : 'bg-white border-slate-200 hover:border-slate-300'} border rounded-2xl p-4 md:p-5 transition shadow-sm`}>
                          <div className="flex flex-col sm:flex-row justify-between items-start mb-4 gap-3">
                            <div className="flex items-center space-x-3">
                              <div className={`p-2 rounded-xl ${
                                log.category === 'Emergency' 
                                  ? 'bg-red-500/10 text-red-400 border border-red-500/20' 
                                  : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                              }`}>
                                {log.category === 'Emergency' ? <AlertTriangle className="h-5 w-5" /> : <PhoneCall className="h-5 w-5" />}
                              </div>
                              <div>
                                <h3 className={`font-semibold ${theme === 'dark' ? 'text-slate-200' : 'text-slate-800'}`}>{log.caller_name || 'Anonymous'}</h3>
                                <p className="text-xs text-slate-500">{new Date(log.timestamp).toLocaleString()}</p>
                              </div>
                            </div>
                            <div className="flex items-center space-x-2">
                              <span className={`text-xs px-2.5 py-1 rounded-full font-medium border ${
                                log.status === 'Escalated' 
                                  ? 'bg-red-500/10 text-red-400 border-red-500/20' 
                                  : log.status === 'Completed' 
                                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                  : `${theme === 'dark' ? 'bg-slate-800 text-slate-400 border-slate-700' : 'bg-slate-100 text-slate-500 border-slate-200'}`
                              }`}>
                                {log.status}
                              </span>
                            </div>
                          </div>

                          <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4 mb-4 text-[11px] md:text-xs ${theme === 'dark' ? 'bg-slate-900/50 border-slate-800/60' : 'bg-slate-50 border-slate-100'} p-3.5 rounded-xl border`}>
                            <div className="flex items-center gap-2 overflow-hidden">
                              <Phone className="h-3.5 w-3.5 text-slate-500 flex-shrink-0" />
                              <span className="text-slate-500 flex-shrink-0">Callback:</span>
                              <span className={`font-medium truncate ${theme === 'dark' ? 'text-slate-200' : 'text-slate-700'}`}>{log.callback_number || 'Not provided'}</span>
                            </div>
                            <div className="flex items-center gap-2 overflow-hidden">
                              <MapPin className="h-3.5 w-3.5 text-slate-500 flex-shrink-0" />
                              <span className="text-slate-500 flex-shrink-0">Address:</span>
                              <span className={`font-medium truncate ${theme === 'dark' ? 'text-slate-200' : 'text-slate-700'}`}>{log.service_address || 'Not provided'}</span>
                            </div>
                            {log.booked_slot && (
                              <div className="flex items-center gap-2 overflow-hidden">
                                <Calendar className="h-3.5 w-3.5 text-emerald-500 flex-shrink-0" />
                                <span className="text-emerald-500 flex-shrink-0">Booked:</span>
                                <span className={`font-semibold truncate ${theme === 'dark' ? 'text-emerald-300' : 'text-emerald-600'}`}>{log.booked_slot}</span>
                              </div>
                            )}
                          </div>

                          <div className="space-y-2">
                            <h4 className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Transcript Excerpt</h4>
                            <p className={`text-sm ${theme === 'dark' ? 'text-slate-300 bg-slate-950/40 border-slate-800' : 'text-slate-700 bg-slate-50 border-slate-200'} p-3 rounded-lg border max-h-32 overflow-y-auto whitespace-pre-wrap leading-relaxed font-mono`}>
                              {log.transcript}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* TAB: APPOINTMENTS */}
              {activeTab === 'appointments' && (
                <div className="space-y-6">
                  <div>
                    <h2 className={`text-2xl font-bold tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Scheduled Calendar Bookings</h2>
                    <p className={`text-sm ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}`}>Appointments booked and confirmed automatically by Sam.</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {appointments.length === 0 ? (
                      <div className={`text-center py-12 ${theme === 'dark' ? 'bg-slate-900/30 border-slate-800' : 'bg-slate-100 border-slate-200'} border rounded-2xl col-span-full`}>
                        <Calendar className="h-10 w-10 text-slate-400 mx-auto mb-3" />
                        <h3 className={`font-semibold ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>No appointments scheduled</h3>
                        <p className="text-xs text-slate-500 mt-1">Bookings scheduled by Sam will appear here automatically.</p>
                      </div>
                    ) : (
                      appointments.map((appt) => (
                        <div key={appt.id} className={`${theme === 'dark' ? 'bg-slate-900/40 border-slate-800 hover:border-slate-700' : 'bg-white border-slate-200 hover:border-slate-300'} border rounded-2xl p-5 transition shadow-sm`}>
                          <div className="flex justify-between items-start mb-3">
                            <h3 className={`font-semibold text-lg ${theme === 'dark' ? 'text-slate-200' : 'text-slate-800'}`}>{appt.customer_name}</h3>
                            <span className="text-xs bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 px-2.5 py-1 rounded-full font-semibold flex items-center gap-1">
                              <CheckCircle className="h-3.5 w-3.5" /> Booked
                            </span>
                          </div>

                          <div className="space-y-2 text-sm">
                            <div className="flex items-center gap-2">
                              <Clock className="h-4 w-4 text-blue-500" />
                              <span className={`font-medium ${theme === 'dark' ? 'text-slate-200' : 'text-slate-700'}`}>{appt.slot}</span>
                            </div>
                            <div className="flex items-center gap-2 text-slate-500">
                              <Phone className="h-4 w-4" />
                              <span>{appt.phone_number}</span>
                            </div>
                            <div className="flex items-center gap-2 text-slate-500">
                              <MapPin className="h-4 w-4" />
                              <span>{appt.address}</span>
                            </div>
                          </div>

                          {appt.details && (
                            <div className={`mt-4 pt-3 border-t ${theme === 'dark' ? 'border-slate-800/60 text-slate-400' : 'border-slate-100 text-slate-500'} text-xs`}>
                              <span className={`font-medium ${theme === 'dark' ? 'text-slate-300' : 'text-slate-700'}`}>Notes: </span>{appt.details}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* TAB: TECHNICIANS */}
              {activeTab === 'technicians' && (
                <div className="space-y-6">
                  <div>
                    <h2 className={`text-2xl font-bold tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>On-Call Technicians</h2>
                    <p className={`text-sm ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}`}>Roster of emergency and standard service dispatchers.</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {technicians.map((tech) => (
                      <div key={tech.id} className={`${theme === 'dark' ? 'bg-slate-900/40 border-slate-800' : 'bg-white border-slate-200'} border rounded-2xl p-5 relative overflow-hidden shadow-sm`}>
                        <div className="flex justify-between items-start mb-3">
                          <h3 className={`font-semibold text-lg ${theme === 'dark' ? 'text-slate-200' : 'text-slate-800'}`}>{tech.name}</h3>
                          <span className={`text-xs px-2.5 py-1 rounded-full font-semibold border ${
                            tech.is_on_call 
                              ? 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20' 
                              : `${theme === 'dark' ? 'bg-slate-800 text-slate-500 border-slate-700' : 'bg-slate-100 text-slate-400 border-slate-200'}`
                          }`}>
                            {tech.is_on_call ? 'On Call' : 'Offline'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mb-3">{tech.specialty || 'General Service Tech'}</p>
                        <p className={`text-sm font-medium ${theme === 'dark' ? 'text-slate-200' : 'text-slate-700'}`}>{tech.phone}</p>
                        
                        {tech.is_on_call === 1 && (
                          <div className="absolute top-0 right-0 h-1.5 w-1.5 bg-red-500 rounded-full animate-ping m-4"></div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB: SETTINGS */}
              {activeTab === 'settings' && (
                <div className="space-y-6">
                  <div>
                    <h2 className={`text-2xl font-bold tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>Virtual Receptionist Settings</h2>
                    <p className={`text-sm ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}`}>Customize welcome prompts and dispatch logic for Sam.</p>
                  </div>

                  <form className={`space-y-4 max-w-2xl ${theme === 'dark' ? 'bg-slate-900/30 border-slate-800' : 'bg-white border-slate-200 shadow-sm'} border rounded-2xl p-4 md:p-6`} onSubmit={(e) => e.preventDefault()}>
                    <div>
                      <label className={`block text-sm font-semibold ${theme === 'dark' ? 'text-slate-300' : 'text-slate-700'} mb-1.5`}>Business Name</label>
                      <input 
                        type="text" 
                        value={settings.business_name} 
                        onChange={(e) => setSettings({ ...settings, business_name: e.target.value })}
                        className={`w-full ${theme === 'dark' ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'} border focus:border-blue-500 focus:outline-none rounded-xl px-4 py-2.5 text-sm transition`}
                      />
                    </div>

                    <div>
                      <label className={`block text-sm font-semibold ${theme === 'dark' ? 'text-slate-300' : 'text-slate-700'} mb-1.5`}>Welcome & Triage Prompt</label>
                      <textarea 
                        rows="3" 
                        value={settings.welcome_greeting} 
                        onChange={(e) => setSettings({ ...settings, welcome_greeting: e.target.value })}
                        className={`w-full ${theme === 'dark' ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'} border focus:border-blue-500 focus:outline-none rounded-xl px-4 py-2.5 text-sm transition whitespace-pre-wrap`}
                      />
                      <p className="text-[10px] md:text-xs text-slate-500 mt-1">First message Sam delivers to determine emergency status.</p>
                    </div>

                    <div>
                      <label className={`block text-sm font-semibold ${theme === 'dark' ? 'text-slate-300' : 'text-slate-700'} mb-1.5`}>Fallback Contact Prompt</label>
                      <textarea 
                        rows="3" 
                        value={settings.fallback_greeting} 
                        onChange={(e) => setSettings({ ...settings, fallback_greeting: e.target.value })}
                        className={`w-full ${theme === 'dark' ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'} border focus:border-blue-500 focus:outline-none rounded-xl px-4 py-2.5 text-sm transition`}
                      />
                    </div>

                    <button 
                      type="button" 
                      onClick={async () => {
                        try {
                          const res = await fetch(`${API_BASE}/settings`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ settings })
                          });
                          if (res.ok) alert('Settings updated successfully!');
                          else throw new Error();
                        } catch (err) {
                          alert('Failed to update settings on the server. Locally stored.');
                        }
                      }}
                      className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm px-6 py-2.5 rounded-xl shadow-lg shadow-blue-500/20 transition w-full sm:w-auto"
                    >
                      Save Settings
                    </button>
                  </form>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Simulated Call Panel Pop-Up */}
      {isSimulatingCall && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-end sm:items-center z-50 p-0 sm:p-4 transition-all">
          <div className={`${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-2xl'} border rounded-t-3xl sm:rounded-3xl w-full max-w-lg overflow-hidden flex flex-col h-[85vh] sm:h-[600px] transition-colors`}>
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-700 to-blue-600 px-5 md:px-6 py-4 flex items-center justify-between text-white shrink-0">
              <div className="flex items-center space-x-3">
                <div className="bg-white/10 p-2 rounded-full animate-pulse">
                  <Phone className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm md:text-base">Test Call Session</h3>
                  <p className="text-[10px] md:text-xs text-blue-100">Live conversation with Sam</p>
                </div>
              </div>
              <button 
                onClick={handleEndSimulation}
                className="text-[10px] md:text-xs bg-red-500/20 hover:bg-red-500/35 border border-red-500/30 px-3 py-1.5 rounded-full font-bold transition text-red-100"
              >
                End Call
              </button>
            </div>

            {/* Chat Body */}
            <div className={`flex-1 p-4 md:p-6 overflow-y-auto space-y-4 ${theme === 'dark' ? 'bg-slate-950' : 'bg-slate-50'} font-sans`}>
              {simulationMessages.map((msg, idx) => (
                <div key={idx} className={`flex ${msg.sender === 'sam' ? 'justify-start' : 'justify-end'}`}>
                  <div className={`flex items-start max-w-[90%] md:max-w-[85%] space-x-2 ${msg.sender === 'sam' ? '' : 'flex-row-reverse space-x-reverse'}`}>
                    <div className={`p-1.5 rounded-full text-xs shrink-0 ${
                      msg.sender === 'sam' ? 'bg-blue-600 text-white' : `${theme === 'dark' ? 'bg-slate-850 text-slate-300' : 'bg-slate-200 text-slate-600'}`
                    }`}>
                      {msg.sender === 'sam' ? <Sparkles className="h-3.5 w-3.5" /> : <User className="h-3.5 w-3.5" />}
                    </div>
                    <div className={`p-3 md:p-3.5 rounded-2xl text-xs md:text-sm leading-relaxed shadow-sm ${
                      msg.sender === 'sam' 
                        ? `${theme === 'dark' ? 'bg-slate-900 text-slate-200 border-slate-800' : 'bg-white text-slate-800 border-slate-200'}` 
                        : 'bg-blue-600 text-white shadow-lg shadow-blue-500/10'
                    } border`}>
                      {msg.text}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Hint Box */}
            <div className={`px-4 md:px-6 py-2 ${theme === 'dark' ? 'bg-slate-900/50 border-slate-850 text-slate-500' : 'bg-white border-slate-100 text-slate-400'} border-t text-[10px] md:text-[11px] flex justify-between shrink-0`}>
              <span className="truncate mr-2">Try saying: <strong className={`${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>"My basement is flooding"</strong></span>
              <span className="shrink-0">Step {simStep}/5</span>
            </div>

            {/* Footer Form */}
            <form onSubmit={handleSendSimMessage} className={`p-3 md:p-4 ${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'} border-t flex gap-2 shrink-0`}>
              <input 
                type="text" 
                value={simulationInput}
                onChange={(e) => setSimulationInput(e.target.value)}
                placeholder="Type your spoken response here..."
                className={`flex-1 ${theme === 'dark' ? 'bg-slate-950 border-slate-850 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'} border focus:border-blue-500 focus:outline-none rounded-xl px-4 py-2.5 text-sm transition`}
              />
              <button 
                type="submit"
                className="bg-blue-600 hover:bg-blue-500 text-white p-2.5 rounded-xl transition shadow-lg shadow-blue-500/15"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
