// Set environment variables for isolated testing
process.env.DATABASE_URL = ':memory:';

const request = require('supertest');
const { app } = require('../src/index');
const { dbQuery } = require('../src/db/connection');
const initDb = require('../src/db/init');

beforeAll(async () => {
  // Initialize and seed in-memory database
  await initDb();
});

afterAll(async () => {
  // Close database connection
  await dbQuery.close();
});

describe('Express REST API Endpoints', () => {
  
  // 1. Health Endpoint
  test('GET /api/health - should return healthy status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toContain(':memory:');
  });

  // 2. Settings Endpoint
  test('GET /api/settings - should retrieve all seed settings', async () => {
    const res = await request(app).get('/api/settings');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.settings).toBeDefined();
    expect(res.body.settings.business_name).toBe('Apex Plumbing & HVAC');
  });

  test('PUT /api/settings - should update a config key', async () => {
    const updatePayload = { key: 'business_name', value: 'Quantum Plumbing Solutions' };
    const res = await request(app)
      .put('/api/settings')
      .send(updatePayload);
    
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);

    // Verify change is persisted in subsequent GET
    const checkRes = await request(app).get('/api/settings');
    expect(checkRes.body.settings.business_name).toBe('Quantum Plumbing Solutions');
  });

  // 3. Technicians Endpoint
  test('GET /api/technicians - should return seed technicians', async () => {
    const res = await request(app).get('/api/technicians');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.technicians)).toBe(true);
    expect(res.body.technicians.length).toBeGreaterThan(0);
    
    const onCallTechs = res.body.technicians.filter(t => t.is_on_call === 1);
    expect(onCallTechs.length).toBeGreaterThan(0); // At least Alice Smith is on-call
  });

  // 4. Appointments Endpoint
  test('GET /api/appointments - should return standard bookings', async () => {
    const res = await request(app).get('/api/appointments');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.appointments)).toBe(true);
  });

  // 5. Call Logs Endpoint
  test('GET /api/calls - should return logs with transcript summaries', async () => {
    const res = await request(app).get('/api/calls');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.callLogs)).toBe(true);
  });

  // 6. Conversational converse endpoint
  test('POST /api/calls/converse - should handle session state machine turns', async () => {
    const sessionId = 'api-test-session-456';

    // A. Start Session
    let res = await request(app)
      .post('/api/calls/converse')
      .send({ sessionId, message: '__START__' });
    
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.reply).toBeDefined();
    expect(res.body.session.state).toBe('GREETING');

    // B. State 1: State welcome to emergency triage
    res = await request(app)
      .post('/api/calls/converse')
      .send({ sessionId, message: 'I have a catastrophic burst pipe flooding my entire kitchen!' });
    
    expect(res.statusCode).toBe(200);
    expect(res.body.session.state).toBe('COLLECT_CONTACT_INFO');
    expect(res.body.session.category).toBe('Emergency');

    // C. State 2: Provide contact details
    res = await request(app)
      .post('/api/calls/converse')
      .send({ sessionId, message: 'My name is Sarah Connor, phone is 555-444-3333, address is 789 Oak Ave, Hillsboro' });
    
    expect(res.statusCode).toBe(200);
    expect(res.body.session.state).toBe('CLOSE');
    expect(res.body.session.status).toBe('Escalated');
    expect(res.body.reply).toContain('Alice Smith'); // On-call specialist dispatched
  });
});
