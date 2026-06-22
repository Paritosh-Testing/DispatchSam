const { dbQuery } = require('../db/connection');

// In-memory active conversational sessions
const sessions = new Map();

// Standard available service slots template (E.g. business hours slots)
const STANDARD_SLOTS = [
  '2026-06-22 09:00 - 11:00',
  '2026-06-22 11:00 - 13:00',
  '2026-06-22 13:00 - 15:00',
  '2026-06-22 15:00 - 17:00',
  '2026-06-23 09:00 - 11:00',
  '2026-06-23 11:00 - 13:00',
  '2026-06-23 13:00 - 15:00',
  '2026-06-23 15:00 - 17:00',
  '2026-06-24 09:00 - 11:00',
  '2026-06-24 11:00 - 13:00'
];

/**
 * Get the next two unbooked slots from database
 */
async function getAvailableSlots() {
  try {
    const bookedAppointments = await dbQuery.all('SELECT slot FROM appointments');
    const bookedSlots = new Set(bookedAppointments.map(a => a.slot));
    
    // Filter out standard slots that are already booked
    const freeSlots = STANDARD_SLOTS.filter(slot => !bookedSlots.has(slot));
    
    // Return next two free slots
    return freeSlots.slice(0, 2);
  } catch (err) {
    console.error('Error getting available slots:', err);
    return STANDARD_SLOTS.slice(0, 2); // Fallback
  }
}

/**
 * Classify if message is an emergency based on keywords
 */
function isEmergencyIssue(text) {
  const emergencyKeywords = [
    'emergency', 'flood', 'flooding', 'burst', 'spraying', 'spray', 'leak', 
    'no heat', 'freezing', 'gas', 'smell', 'spark', 'sewage', 'backup', 
    'fire', 'gushing', 'overflowing', 'critical'
  ];
  const textLower = text.toLowerCase();
  return emergencyKeywords.some(keyword => textLower.includes(keyword));
}

/**
 * Helper to extract name
 */
function extractName(text) {
  // Common introduction patterns
  const patterns = [
    /my name is\s+([A-Za-z\s]+)(?:\.|,|\band\b|$)/i,
    /this is\s+([A-Za-z\s]+)(?:\.|,|\band\b|$)/i,
    /i am\s+([A-Za-z\s]+)(?:\.|,|\band\b|$)/i,
    /i'm\s+([A-Za-z\s]+)(?:\.|,|\band\b|$)/i
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      let name = match[1].trim();
      // Clean up common suffix verbs/adverbs
      name = name.replace(/\s+(calling|here|speaking|on the phone)$/i, '');
      return name;
    }
  }
  return null;
}

/**
 * Helper to extract phone number
 */
function extractPhone(text) {
  const phoneRegex = /(\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/;
  const match = text.match(phoneRegex);
  return match ? match[0].trim() : null;
}

/**
 * Helper to extract address
 */
function extractAddress(text) {
  // Look for patterns like "123 Main St", "address is 456 Evergreen Terrace", etc.
  const addressPatterns = [
    /address is\s+([^.\n]+)/i,
    /live at\s+([^.\n]+)/i,
    /location is\s+([^.\n]+)/i,
    /\d+\s+[A-Za-z0-9\s]+(?:street|st|avenue|ave|road|rd|boulevard|blvd|lane|ln|drive|dr|court|ct|terrace|ter|way|circle|cir|square|sq)/i
  ];

  for (const pattern of addressPatterns) {
    const match = text.match(pattern);
    if (match) {
      return match[1] ? match[1].trim() : match[0].trim();
    }
  }
  return null;
}

/**
 * Initialize a new call session
 */
function createSession(sessionId) {
  const session = {
    id: sessionId,
    state: 'GREETING',
    caller_name: null,
    callback_number: null,
    service_address: null,
    issue: null,
    category: 'Unknown',
    booked_slot: null,
    available_slots: [],
    transcript: [],
    status: 'In-Progress'
  };
  sessions.set(sessionId, session);
  return session;
}

/**
 * Retrieve session or create if not exists
 */
function getSession(sessionId) {
  if (!sessions.has(sessionId)) {
    return createSession(sessionId);
  }
  return sessions.get(sessionId);
}

/**
 * Run the State Machine over caller message
 */
async function processMessage(sessionId, messageText) {
  const session = getSession(sessionId);
  
  // Special start command to get the welcome greeting
  if (messageText === '__START__') {
    let welcomeGreeting = "Thank you for calling Apex Plumbing and HVAC. This is Sam, your virtual receptionist. Are you calling for a routine service booking, or is this an emergency?";
    try {
      const setting = await dbQuery.get("SELECT value FROM settings WHERE key = 'welcome_greeting'");
      if (setting && setting.value) {
        welcomeGreeting = setting.value;
      }
    } catch (e) {
      console.error("Error reading welcome greeting:", e);
    }
    
    session.state = 'GREETING';
    session.transcript = [{ sender: 'sam', text: welcomeGreeting }];
    return {
      reply: welcomeGreeting,
      session: session
    };
  }

  // Save user's input to transcript
  session.transcript.push({ sender: 'caller', text: messageText });
  
  let samReply = '';
  
  // State Machine logic
  switch (session.state) {
    case 'GREETING': {
      // Caller has replied to welcome greeting. Let's analyze the issue.
      session.issue = messageText;
      const isEmergency = isEmergencyIssue(messageText);
      
      if (isEmergency) {
        session.category = 'Emergency';
        samReply = "Oh dear, that is definitely an emergency. I am going to get you escalated to our on-call technician immediately. First, can I please have your full name, callback number, and service address?";
        session.state = 'COLLECT_CONTACT_INFO';
      } else {
        session.category = 'Standard';
        samReply = "I can certainly help you book a routine service appointment for that. First, can I please get your full name, callback number, and service address?";
        session.state = 'COLLECT_CONTACT_INFO';
      }
      break;
    }

    case 'COLLECT_CONTACT_INFO': {
      // Analyze current reply and try to extract Name, Phone, and Address
      const name = extractName(messageText);
      const phone = extractPhone(messageText);
      const address = extractAddress(messageText);
      
      if (name && !session.caller_name) session.caller_name = name;
      if (phone && !session.callback_number) session.callback_number = phone;
      if (address && !session.service_address) session.service_address = address;
      
      // If we didn't extract name from standard patterns but text is short and we don't have name, let's treat the text as name
      if (!session.caller_name && messageText.split(' ').length <= 3 && !phone && !address) {
        session.caller_name = messageText.trim();
      }

      // Check what is still missing
      const missingFields = [];
      if (!session.caller_name) missingFields.push('your full name');
      if (!session.callback_number) missingFields.push('callback number');
      if (!session.service_address) missingFields.push('service address');

      if (missingFields.length > 0) {
        // Prompt for missing fields
        if (missingFields.length === 3) {
          samReply = "Could you please specify your name, callback number, and service address so we can complete this?";
        } else if (missingFields.length === 2) {
          samReply = `Thank you. Could you please also provide your ${missingFields[0]} and ${missingFields[1]}?`;
        } else {
          samReply = `Got it. What is your ${missingFields[0]}?`;
        }
      } else {
        // All contact info gathered! Transition based on category
        if (session.category === 'Emergency') {
          // Trigger dispatch escalation immediately
          session.state = 'CLOSE';
          samReply = await triggerEscalation(session);
        } else {
          // Standard: Fetch and offer available booking slots
          session.available_slots = await getAvailableSlots();
          session.state = 'OFFER_SLOTS';
          samReply = `Thank you, ${session.caller_name}. I have registered your details. We have two available appointment slots: ${session.available_slots[0]}, or ${session.available_slots[1]}. Which of these works best for you?`;
        }
      }
      break;
    }

    case 'OFFER_SLOTS': {
      const lowerText = messageText.toLowerCase();
      let selectedSlot = null;

      // Determine which slot was selected (e.g., "first one", "second", "9 am", "11:00", etc.)
      if (session.available_slots.length > 0) {
        if (lowerText.includes('first') || lowerText.includes('1st') || lowerText.includes(session.available_slots[0].split(' ')[1]) || lowerText.includes('one') || lowerText.includes('former')) {
          selectedSlot = session.available_slots[0];
        } else if (lowerText.includes('second') || lowerText.includes('2nd') || lowerText.includes(session.available_slots[1].split(' ')[1]) || lowerText.includes('two') || lowerText.includes('latter')) {
          selectedSlot = session.available_slots[1];
        } else {
          // Fallback check if user explicitly mentions the time of slot
          for (const slot of session.available_slots) {
            if (lowerText.includes(slot.substring(11, 16)) || lowerText.includes(slot.substring(11, 13))) {
              selectedSlot = slot;
              break;
            }
          }
        }
      }

      if (selectedSlot) {
        session.booked_slot = selectedSlot;
        session.state = 'CLOSE';
        
        // Save appointment to DB
        await dbQuery.run(
          'INSERT INTO appointments (customer_name, phone_number, address, slot, details) VALUES (?, ?, ?, ?, ?)',
          [session.caller_name, session.callback_number, session.service_address, selectedSlot, `AI Booked: ${session.issue}`]
        );

        samReply = `Perfect! I have successfully scheduled your appointment for ${selectedSlot}. A technician will meet you at ${session.service_address}. Thank you for choosing us, have a wonderful day!`;
        session.status = 'Completed';
        
        // Write call log to database
        await saveCallLog(session);
      } else {
        // If could not parse option, ask again nicely
        samReply = `I'm sorry, I didn't quite catch that. Could you please specify if you'd prefer the first slot (${session.available_slots[0]}) or the second slot (${session.available_slots[1]})?`;
      }
      break;
    }

    case 'CLOSE': {
      samReply = "The call has concluded. Thank you for calling and have a wonderful day!";
      break;
    }

    default: {
      samReply = "I am ready to help. Can you please tell me if you have a routine service request or an emergency?";
      session.state = 'GREETING';
    }
  }

  // Save Sam's reply to transcript
  session.transcript.push({ sender: 'sam', text: samReply });
  
  return {
    reply: samReply,
    session: session
  };
}

/**
 * Handle Emergency escalation trigger
 */
async function triggerEscalation(session) {
  session.status = 'Escalated';
  
  try {
    // Find active on-call technician
    const activeTech = await dbQuery.get('SELECT * FROM technicians WHERE is_on_call = 1 LIMIT 1');
    
    // Save call log to DB
    await saveCallLog(session);
    
    // Simulate paging/dispatch alert notification
    console.log(`[DISPATCH SYSTEM] Paging technician ${activeTech ? activeTech.name : 'Emergency Team'} for urgent issue: ${session.issue} at ${session.service_address}. Contact callback: ${session.callback_number}`);

    if (activeTech) {
      return `I understand the urgency of this. I have immediately paged and dispatched our on-call specialist, ${activeTech.name}. They will call you at ${session.callback_number} within 10 minutes to help with your issue at ${session.service_address}. Stay safe!`;
    } else {
      return `I understand the urgency. I have paged our emergency dispatch center and flagged your issue at ${session.service_address}. An emergency technician will call you back at ${session.callback_number} immediately. Stay safe!`;
    }
  } catch (err) {
    console.error('Error in emergency escalation:', err);
    return `Your emergency has been registered. We are paging our on-call team to contact you at ${session.callback_number} immediately. Stay safe!`;
  }
}

/**
 * Write finished session call log to database
 */
async function saveCallLog(session) {
  try {
    const fullTranscript = session.transcript
      .map(t => `${t.sender === 'sam' ? 'Sam' : 'Caller'}: ${t.text}`)
      .join('\n');

    await dbQuery.run(
      `INSERT INTO call_logs 
       (caller_name, callback_number, service_address, category, transcript, summary, status, booked_slot) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        session.caller_name || 'Anonymous',
        session.callback_number || 'Not provided',
        session.service_address || 'Not provided',
        session.category,
        fullTranscript,
        session.issue || 'No issue description captured.',
        session.status,
        session.booked_slot
      ]
    );

    // Fetch the inserted log for real-time broadcast if needed
    const lastLog = await dbQuery.get('SELECT * FROM call_logs ORDER BY id DESC LIMIT 1');
    if (global.broadcastCallLogUpdate) {
      global.broadcastCallLogUpdate(lastLog);
    }
  } catch (err) {
    console.error('Error saving session call log:', err);
  }
}

module.exports = {
  createSession,
  getSession,
  processMessage,
  getAvailableSlots,
  isEmergencyIssue,
  extractName,
  extractPhone,
  extractAddress,
  sessions
};
