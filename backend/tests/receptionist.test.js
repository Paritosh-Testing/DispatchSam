// Set environment variables for isolated testing
process.env.DATABASE_URL = ':memory:';

const { db, dbQuery } = require('../src/db/connection');
const initDb = require('../src/db/init');
const receptionistService = require('../src/services/receptionistService');

beforeAll(async () => {
  // Initialize and seed in-memory database
  await initDb();
});

afterAll(async () => {
  // Close database connection
  await dbQuery.close();
});

describe('Triage & Keyword Classification Logic', () => {
  test('should classify emergency keywords correctly', () => {
    expect(receptionistService.isEmergencyIssue('My basement is flooding right now!')).toBe(true);
    expect(receptionistService.isEmergencyIssue('There is an active burst pipe spraying water')).toBe(true);
    expect(receptionistService.isEmergencyIssue('Our AC is blowing cold air but I need a routine check')).toBe(false);
    expect(receptionistService.isEmergencyIssue('I have a clogged kitchen sink drain')).toBe(false);
    expect(receptionistService.isEmergencyIssue('Critical sewage backup in restroom')).toBe(true);
  });
});

describe('Entity Extraction Patterns', () => {
  test('should extract names using introductory phrases', () => {
    expect(receptionistService.extractName('Hello, my name is John Doe')).toBe('John Doe');
    expect(receptionistService.extractName('This is Sarah Connor calling')).toBe('Sarah Connor');
    expect(receptionistService.extractName('I am Charlie Brown')).toBe('Charlie Brown');
    expect(receptionistService.extractName("Hi, I'm Bob Johnson")).toBe('Bob Johnson');
    expect(receptionistService.extractName('I just have a question')).toBeNull();
  });

  test('should extract US phone numbers from text', () => {
    expect(receptionistService.extractPhone('Call me at 555-123-4567 please')).toBe('555-123-4567');
    expect(receptionistService.extractPhone('My callback number is +1 (555) 987-6543')).toBe('+1 (555) 987-6543');
    expect(receptionistService.extractPhone('5552345678')).toBe('5552345678');
    expect(receptionistService.extractPhone('Just call me Bob')).toBeNull();
  });

  test('should extract US addresses from conversational replies', () => {
    expect(receptionistService.extractAddress('My address is 123 Main St, Springfield')).toBe('123 Main St, Springfield');
    expect(receptionistService.extractAddress('I live at 456 Evergreen Terrace')).toBe('456 Evergreen Terrace');
    expect(receptionistService.extractAddress('Please send help to 789 Elm Road')).toBe('789 Elm Road');
    expect(receptionistService.extractAddress('Plumbing emergency')).toBeNull();
  });
});

describe('Conversational State Machine Turns', () => {
  const sessionId = 'test-session-123';

  test('should initialize session and return greeting on __START__', async () => {
    const result = await receptionistService.processMessage(sessionId, '__START__');
    expect(result.reply).toContain('Thank you for calling Apex Plumbing and HVAC');
    
    const session = receptionistService.getSession(sessionId);
    expect(session.state).toBe('GREETING');
  });

  test('should identify emergency and transition to COLLECT_CONTACT_INFO', async () => {
    const result = await receptionistService.processMessage(sessionId, 'My basement is flooding right now!');
    expect(result.reply).toContain('emergency');
    expect(result.reply).toContain('full name, callback number, and service address');
    
    const session = receptionistService.getSession(sessionId);
    expect(session.state).toBe('COLLECT_CONTACT_INFO');
    expect(session.category).toBe('Emergency');
    expect(session.issue).toBe('My basement is flooding right now!');
  });

  test('should prompt for missing fields if only partial info is provided', async () => {
    const result = await receptionistService.processMessage(sessionId, "This is John Doe. My phone is 555-123-4567");
    
    // Name and phone collected, but address is missing
    const session = receptionistService.getSession(sessionId);
    expect(session.caller_name).toBe('John Doe');
    expect(session.callback_number).toBe('555-123-4567');
    expect(session.service_address).toBeNull();
    
    expect(result.reply).toContain('service address');
  });

  test('should complete emergency collection and trigger escalation on final field', async () => {
    const result = await receptionistService.processMessage(sessionId, "I live at 123 Main Street");
    
    const session = receptionistService.getSession(sessionId);
    expect(session.service_address).toBe('123 Main Street');
    expect(session.state).toBe('CLOSE');
    expect(session.status).toBe('Escalated');
    
    // Check that Sam mentions escalation and the on-call technician Alice Smith
    expect(result.reply.toLowerCase()).toContain('dispatched');
    expect(result.reply).toContain('Alice Smith');
  });
});

describe('Routine Booking Flow and Slots Algorithm', () => {
  const routineSessionId = 'test-session-routine';

  test('should start and proceed to routine booking flow', async () => {
    // 1. Start call
    let result = await receptionistService.processMessage(routineSessionId, '__START__');
    
    // 2. Report standard issue
    result = await receptionistService.processMessage(routineSessionId, 'I have a clogged sink and need a drain cleaning.');
    expect(result.reply).toContain('routine service appointment');
    
    const session = receptionistService.getSession(routineSessionId);
    expect(session.category).toBe('Standard');

    // 3. Provide contact info
    result = await receptionistService.processMessage(routineSessionId, 'My name is Bob Johnson, phone is +1 (555) 234-5678, living at 456 Evergreen Terrace');
    expect(session.caller_name).toBe('Bob Johnson');
    expect(session.callback_number).toBe('+1 (555) 234-5678');
    expect(session.service_address).toBe('456 Evergreen Terrace');
    
    expect(session.state).toBe('OFFER_SLOTS');
    expect(result.reply).toContain('available appointment slots');

    // 4. Select the first offered slot
    const firstSlot = session.available_slots[0];
    result = await receptionistService.processMessage(routineSessionId, 'I will take the first one.');
    
    expect(session.state).toBe('CLOSE');
    expect(session.status).toBe('Completed');
    expect(session.booked_slot).toBe(firstSlot);
    expect(result.reply).toContain('successfully scheduled');

    // 5. Verify appointment was saved in database
    const appt = await dbQuery.get('SELECT * FROM appointments WHERE customer_name = ?', ['Bob Johnson']);
    expect(appt).toBeDefined();
    expect(appt.slot).toBe(firstSlot);
    expect(appt.address).toBe('456 Evergreen Terrace');
  });
});
