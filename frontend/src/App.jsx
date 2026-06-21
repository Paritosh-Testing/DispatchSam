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
  Sparkles
} from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

function App() {
  const [activeTab, setActiveTab] = useState('calls');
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
  }, []);

  // Simulate AI responses
  const handleStartSimulation = () => {
    setIsSimulatingCall(true);
    setSimStep(1);
    setSimulationMessages([
      { sender: 'sam', text: settings.welcome_greeting || 'Thank you for calling. This is Sam, how can I help you today?' }
    ]);
  };

  const handleEndSimulation = async () => {
    setIsSimulatingCall(false);
    
    // Save simulation log to backend if we gathered some data
    if (simulationMessages.length > 1) {
      const fullTranscript = simulationMessages
        .map(m => `${m.sender === 'sam' ? 'Sam' : 'Caller'}: ${m.text}`)
        .join('\n');

      const isEmergency = simCategory === 'Emergency' || 
        simulationMessages.some(m => m.text.toLowerCase().includes('emergency') || m.text.toLowerCase().includes('flood') || m.text.toLowerCase().includes('leak'));

      const newLog = {
        caller_name: simCallerName || 'Mock Caller',
        callback_number: simCallerPhone || '+1 (555) 999-9999',
        service_address: simCallerAddress || 'Mock Address',
        category: isEmergency ? 'Emergency' : 'Standard',
        transcript: fullTranscript,
        summary: isEmergency 
          ? `Emergency escalation log for ${simCallerName || 'Mock Caller'}. Flooding or urgent repair reported.`
          : `Routine service inquiry. Scheduled appointment for routine repair.`,
        status: isEmergency ? 'Escalated' : 'Completed',
        booked_slot: isEmergency ? null : '2026-06-23 10:00 - 12:00'
      };

      try {
        await fetch(`${API_BASE}/calls`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newLog)
        });
        
        // If standard booking, create appointment too
        if (!isEmergency) {
          await fetch(`${API_BASE}/appointments`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              customer_name: newLog.caller_name,
              phone_number: newLog.callback_number,
              address: newLog.service_address,
              slot: '2026-06-23 10:00 - 12:00',
              details: 'AI simulated booking from testing widget.'
            })
          }).catch(() => null);
        }

        fetchData();
      } catch (err) {
        console.error('Failed to write mock log:', err);
      }
    }

    // Reset fields
    setSimulationMessages([]);
    setSimulationInput('');
    setSimCallerName('');
    setSimCallerPhone('');
    setSimCallerAddress('');
    setSimCategory('Standard');
    setSimStep(0);
  };

  const handleSendSimMessage = (e) => {
    e.preventDefault();
    if (!simulationInput.trim()) return;

    const userText = simulationInput;
    const updatedMsgs = [...simulationMessages, { sender: 'user', text: userText }];
    setSimulationMessages(updatedMsgs);
    setSimulationInput('');

    // AI simulation rules/states
    setTimeout(() => {
      let responseText = '';
      if (simStep === 1) {
        responseText = `I would be happy to assist you. To get started, could you please tell me your full name?`;
        setSimStep(2);
      } else if (simStep === 2) {
        setSimCallerName(userText);
        responseText = `Thanks, ${userText}. Can you please provide a good callback phone number and your service address?`;
        setSimStep(3);
      } else if (simStep === 3) {
        // Parse simple phone/address
        const parts = userText.split(',');
        setSimCallerPhone(parts[0] || '555-0199');
        setSimCallerAddress(parts[1] || '742 Evergreen Terrace');
        
        const testEmergency = simulationMessages.some(m => m.text.toLowerCase().includes('flood') || m.text.toLowerCase().includes('leak') || m.text.toLowerCase().includes('emergency'));
        
        if (testEmergency) {
          setSimCategory('Emergency');
          responseText = `I understand this is an urgent matter. Since this is an emergency, I am immediately escalating this to our on-call technician, Alice Smith. She will call you back at ${parts[0] || 'your number'} in under 10 minutes. Stay safe!`;
          setSimStep(4);
        } else {
          setSimCategory('Standard');
          responseText = `Thank you. I have found an available routine booking slot tomorrow, June 23rd, between 10:00 AM and 12:00 PM. Would that slot work for you, or would you prefer a afternoon slot?`;
          setSimStep(4);
        }
      } else if (simStep === 4) {
        if (simCategory === 'Emergency') {
          responseText = `Thank you for calling Apex Plumbing. Alice is already dispatched. I will end our call now. Goodbye!`;
        } else {
          responseText = `Excellent! I have successfully scheduled your appointment for June 23rd, 10:00 AM - 12:00 PM. A confirmation has been logged. Thank you for choosing Apex! Goodbye!`;
        }
        setSimStep(5);
      } else {
        responseText = `The call has concluded. Please click "End Call" to save the log and refresh the dashboard.`;
      }

      setSimulationMessages(prev => [...prev, { sender: 'sam', text: responseText }]);
    }, 1000);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Top Navigation Bar */}
      <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur px-6 py-4 flex justify-between items-center">
        <div className="flex items-center space-x-3">
          <div className="bg-blue-600 p-2 rounded-lg text-white shadow-lg shadow-blue-500/20">
            <Sparkles className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">{settings.business_name}</h1>
            <p className="text-xs text-slate-400">AI Receptionist Sam • Live Dashboard</p>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          {error && (
            <span className="text-xs bg-amber-500/10 text-amber-400 border border-amber-500/20 px-3 py-1.5 rounded-full flex items-center gap-1">
              <AlertTriangle className="h-3.5 w-3.5" /> Demo Mode
            </span>
          )}
          <button 
            onClick={fetchData} 
            className="p-2 text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition"
            title="Refresh Data"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
          <div className="flex items-center space-x-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-3.5 py-1.5 rounded-full text-xs font-semibold">
            <Activity className="h-3.5 w-3.5 animate-pulse" /> Active Phone Line
          </div>
        </div>
      </header>

      {/* Main Content Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar */}
        <nav className="w-64 border-r border-slate-800 bg-slate-900/20 p-4 space-y-2">
          <button
            onClick={() => setActiveTab('calls')}
            className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-sm font-medium transition ${
              activeTab === 'calls' 
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/15' 
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <PhoneCall className="h-4 w-4" />
            <span>Call Logs</span>
            <span className="ml-auto bg-slate-850 text-xs px-2 py-0.5 rounded-md text-slate-300">
              {callLogs.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('appointments')}
            className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-sm font-medium transition ${
              activeTab === 'appointments' 
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/15' 
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Calendar className="h-4 w-4" />
            <span>Calendar Bookings</span>
            <span className="ml-auto bg-slate-850 text-xs px-2 py-0.5 rounded-md text-slate-300">
              {appointments.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('technicians')}
            className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-sm font-medium transition ${
              activeTab === 'technicians' 
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/15' 
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Users className="h-4 w-4" />
            <span>On-Call Techs</span>
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-sm font-medium transition ${
              activeTab === 'settings' 
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/15' 
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Settings className="h-4 w-4" />
            <span>Live Settings</span>
          </button>

          <div className="pt-8 px-4">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Simulate Calls</h3>
              <p className="text-xs text-slate-500 mb-4">Launch a live conversational simulation with Sam to test booking logic.</p>
              <button 
                onClick={handleStartSimulation}
                disabled={isSimulatingCall}
                className="w-full bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 hover:border-slate-600 text-xs py-2 px-3 rounded-lg font-medium transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Phone className="h-3.5 w-3.5 text-blue-400" /> Test Call Sam
              </button>
            </div>
          </div>
        </nav>

        {/* Dynamic Content Panel */}
        <main className="flex-1 p-6 overflow-y-auto bg-slate-950">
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
                      <h2 className="text-2xl font-bold tracking-tight">Call Reception Logs</h2>
                      <p className="text-sm text-slate-400">Real-time recording and transcription of incoming voice calls.</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4">
                    {callLogs.length === 0 ? (
                      <div className="text-center py-12 bg-slate-900/30 border border-slate-800 rounded-2xl">
                        <PhoneCall className="h-10 w-10 text-slate-600 mx-auto mb-3" />
                        <h3 className="font-semibold text-slate-400">No calls received yet</h3>
                        <p className="text-xs text-slate-500 mt-1">Use the "Test Call Sam" tool on the left to simulate a receptionist call.</p>
                      </div>
                    ) : (
                      callLogs.map((log) => (
                        <div key={log.id} className="bg-slate-900/40 border border-slate-800 rounded-2xl p-5 hover:border-slate-700 transition">
                          <div className="flex justify-between items-start mb-4">
                            <div className="flex items-center space-x-3">
                              <div className={`p-2 rounded-xl ${
                                log.category === 'Emergency' 
                                  ? 'bg-red-500/10 text-red-400 border border-red-500/20' 
                                  : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                              }`}>
                                {log.category === 'Emergency' ? <AlertTriangle className="h-5 w-5" /> : <PhoneCall className="h-5 w-5" />}
                              </div>
                              <div>
                                <h3 className="font-semibold text-slate-200">{log.caller_name || 'Anonymous'}</h3>
                                <p className="text-xs text-slate-500">{new Date(log.timestamp).toLocaleString()}</p>
                              </div>
                            </div>
                            <div className="flex items-center space-x-2">
                              <span className={`text-xs px-2.5 py-1 rounded-full font-medium border ${
                                log.status === 'Escalated' 
                                  ? 'bg-red-500/10 text-red-400 border-red-500/20' 
                                  : log.status === 'Completed' 
                                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                  : 'bg-slate-800 text-slate-400 border-slate-700'
                              }`}>
                                {log.status}
                              </span>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4 text-xs bg-slate-900/50 p-3.5 rounded-xl border border-slate-800/60">
                            <div className="flex items-center gap-2">
                              <Phone className="h-3.5 w-3.5 text-slate-500" />
                              <span className="text-slate-400">Callback:</span>
                              <span className="text-slate-200 font-medium">{log.callback_number || 'Not provided'}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <MapPin className="h-3.5 w-3.5 text-slate-500" />
                              <span className="text-slate-400">Address:</span>
                              <span className="text-slate-200 font-medium">{log.service_address || 'Not provided'}</span>
                            </div>
                            {log.booked_slot && (
                              <div className="flex items-center gap-2">
                                <Calendar className="h-3.5 w-3.5 text-emerald-500" />
                                <span className="text-emerald-400">Booked:</span>
                                <span className="text-emerald-300 font-semibold">{log.booked_slot}</span>
                              </div>
                            )}
                          </div>

                          <div className="space-y-2">
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Transcript Excerpt</h4>
                            <p className="text-sm text-slate-300 bg-slate-950/40 p-3 rounded-lg border border-slate-800 max-h-32 overflow-y-auto whitespace-pre-wrap leading-relaxed font-mono">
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
                    <h2 className="text-2xl font-bold tracking-tight">Scheduled Calendar Bookings</h2>
                    <p className="text-sm text-slate-400">Appointments booked and confirmed automatically by Sam.</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {appointments.length === 0 ? (
                      <div className="text-center py-12 bg-slate-900/30 border border-slate-800 rounded-2xl col-span-2">
                        <Calendar className="h-10 w-10 text-slate-600 mx-auto mb-3" />
                        <h3 className="font-semibold text-slate-400">No appointments scheduled</h3>
                        <p className="text-xs text-slate-500 mt-1">Bookings scheduled by Sam will appear here automatically.</p>
                      </div>
                    ) : (
                      appointments.map((appt) => (
                        <div key={appt.id} className="bg-slate-900/40 border border-slate-800 rounded-2xl p-5 hover:border-slate-700 transition">
                          <div className="flex justify-between items-start mb-3">
                            <h3 className="font-semibold text-slate-200 text-lg">{appt.customer_name}</h3>
                            <span className="text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2.5 py-1 rounded-full font-semibold flex items-center gap-1">
                              <CheckCircle className="h-3.5 w-3.5" /> Booked
                            </span>
                          </div>

                          <div className="space-y-2 text-sm text-slate-300">
                            <div className="flex items-center gap-2">
                              <Clock className="h-4 w-4 text-blue-400" />
                              <span className="font-medium text-slate-200">{appt.slot}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Phone className="h-4 w-4 text-slate-400" />
                              <span>{appt.phone_number}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <MapPin className="h-4 w-4 text-slate-400" />
                              <span>{appt.address}</span>
                            </div>
                          </div>

                          {appt.details && (
                            <div className="mt-4 pt-3 border-t border-slate-800/60 text-xs text-slate-400">
                              <span className="font-medium text-slate-300">Notes: </span>{appt.details}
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
                    <h2 className="text-2xl font-bold tracking-tight">On-Call Technicians</h2>
                    <p className="text-sm text-slate-400">Roster of emergency and standard service dispatchers.</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {technicians.map((tech) => (
                      <div key={tech.id} className="bg-slate-900/40 border border-slate-800 rounded-2xl p-5 relative overflow-hidden">
                        <div className="flex justify-between items-start mb-3">
                          <h3 className="font-semibold text-slate-200 text-lg">{tech.name}</h3>
                          <span className={`text-xs px-2.5 py-1 rounded-full font-semibold border ${
                            tech.is_on_call 
                              ? 'bg-red-500/10 text-red-400 border-red-500/20' 
                              : 'bg-slate-800 text-slate-500 border-slate-700'
                          }`}>
                            {tech.is_on_call ? 'On Call' : 'Offline'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mb-3">{tech.specialty || 'General Service Tech'}</p>
                        <p className="text-sm text-slate-200 font-medium">{tech.phone}</p>
                        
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
                    <h2 className="text-2xl font-bold tracking-tight">Virtual Receptionist Settings</h2>
                    <p className="text-sm text-slate-400">Customize welcome prompts and dispatch logic for Sam.</p>
                  </div>

                  <form className="space-y-4 max-w-2xl bg-slate-900/30 border border-slate-800 rounded-2xl p-6" onSubmit={(e) => e.preventDefault()}>
                    <div>
                      <label className="block text-sm font-semibold text-slate-300 mb-1.5">Business Name</label>
                      <input 
                        type="text" 
                        value={settings.business_name} 
                        onChange={(e) => setSettings({ ...settings, business_name: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-850 focus:border-blue-500 focus:outline-none rounded-xl px-4 py-2.5 text-sm text-slate-100 transition"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-slate-300 mb-1.5">Welcome & Triage Prompt</label>
                      <textarea 
                        rows="3" 
                        value={settings.welcome_greeting} 
                        onChange={(e) => setSettings({ ...settings, welcome_greeting: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-850 focus:border-blue-500 focus:outline-none rounded-xl px-4 py-2.5 text-sm text-slate-100 transition whitespace-pre-wrap"
                      />
                      <p className="text-xs text-slate-500 mt-1">First message Sam delivers to determine emergency status.</p>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-slate-300 mb-1.5">Fallback Contact Prompt</label>
                      <textarea 
                        rows="3" 
                        value={settings.fallback_greeting} 
                        onChange={(e) => setSettings({ ...settings, fallback_greeting: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-850 focus:border-blue-500 focus:outline-none rounded-xl px-4 py-2.5 text-sm text-slate-100 transition"
                      />
                    </div>

                    <button 
                      type="button" 
                      onClick={async () => {
                        try {
                          await fetch(`${API_BASE}/settings`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ settings })
                          });
                          alert('Settings updated successfully!');
                        } catch (err) {
                          alert('Failed to update settings on the server. Locally stored.');
                        }
                      }}
                      className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm px-4 py-2 rounded-xl shadow-lg shadow-blue-500/10 transition"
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
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col h-[550px]">
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-700 to-blue-600 px-6 py-4 flex items-center justify-between text-white">
              <div className="flex items-center space-x-3">
                <div className="bg-white/10 p-2 rounded-full animate-bounce">
                  <Phone className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold">Test Call Session</h3>
                  <p className="text-xs text-blue-100">Live conversation with Sam</p>
                </div>
              </div>
              <button 
                onClick={handleEndSimulation}
                className="text-xs bg-red-500/20 hover:bg-red-500/35 border border-red-500/30 px-3 py-1.5 rounded-full font-bold transition text-red-200"
              >
                End Call
              </button>
            </div>

            {/* Chat Body */}
            <div className="flex-1 p-6 overflow-y-auto space-y-4 bg-slate-950 font-sans">
              {simulationMessages.map((msg, idx) => (
                <div key={idx} className={`flex ${msg.sender === 'sam' ? 'justify-start' : 'justify-end'}`}>
                  <div className={`flex items-start max-w-[85%] space-x-2 ${msg.sender === 'sam' ? '' : 'flex-row-reverse space-x-reverse'}`}>
                    <div className={`p-1.5 rounded-full text-xs ${
                      msg.sender === 'sam' ? 'bg-blue-600 text-white' : 'bg-slate-850 text-slate-300'
                    }`}>
                      {msg.sender === 'sam' ? <Sparkles className="h-3.5 w-3.5" /> : <User className="h-3.5 w-3.5" />}
                    </div>
                    <div className={`p-3.5 rounded-2xl text-sm leading-relaxed ${
                      msg.sender === 'sam' 
                        ? 'bg-slate-900 text-slate-200 border border-slate-800' 
                        : 'bg-blue-600 text-white shadow-lg shadow-blue-500/10'
                    }`}>
                      {msg.text}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Hint Box */}
            <div className="px-6 py-2 bg-slate-900/50 border-t border-slate-850 text-[11px] text-slate-500 flex justify-between">
              <span>Try saying: <strong className="text-slate-400">"My basement is flooding"</strong> to test Emergency dispatch.</span>
              <span>Step {simStep}/5</span>
            </div>

            {/* Footer Form */}
            <form onSubmit={handleSendSimMessage} className="p-4 bg-slate-900 border-t border-slate-800 flex gap-2">
              <input 
                type="text" 
                value={simulationInput}
                onChange={(e) => setSimulationInput(e.target.value)}
                placeholder="Type your spoken response here..."
                className="flex-1 bg-slate-950 border border-slate-850 focus:border-blue-500 focus:outline-none rounded-xl px-4 py-2.5 text-sm text-slate-100 transition"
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
