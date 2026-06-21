const { dbQuery } = require('./connection');

async function initDb() {
  console.log('Initializing SQLite Database schema...');
  
  try {
    // 1. Create settings table
    console.log('Creating settings table...');
    await dbQuery.exec(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )
    `);

    // 2. Create technicians table
    console.log('Creating technicians table...');
    await dbQuery.exec(`
      CREATE TABLE IF NOT EXISTS technicians (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        specialty TEXT,
        is_on_call INTEGER DEFAULT 0
      )
    `);

    // 3. Create appointments table
    console.log('Creating appointments table...');
    await dbQuery.exec(`
      CREATE TABLE IF NOT EXISTS appointments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_name TEXT NOT NULL,
        phone_number TEXT NOT NULL,
        address TEXT,
        slot TEXT NOT NULL,
        details TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 4. Create call_logs table
    console.log('Creating call_logs table...');
    await dbQuery.exec(`
      CREATE TABLE IF NOT EXISTS call_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        caller_name TEXT,
        callback_number TEXT,
        service_address TEXT,
        category TEXT, -- 'Emergency', 'Standard', 'Unknown'
        transcript TEXT,
        summary TEXT,
        status TEXT, -- 'Completed', 'Escalated', 'Failed', 'In-Progress'
        booked_slot TEXT
      )
    `);

    // Seeding initial data
    console.log('Seeding initial data...');

    // Seed settings (only if table is empty)
    const settingsCount = await dbQuery.get('SELECT COUNT(*) as count FROM settings');
    if (settingsCount.count === 0) {
      console.log('Seeding settings...');
      const defaultSettings = [
        { key: 'business_name', value: 'Apex Plumbing & HVAC' },
        { key: 'welcome_greeting', value: 'Thank you for calling Apex Plumbing and HVAC. This is Sam, your virtual receptionist. Are you calling for a routine service booking, or is this an emergency?' },
        { key: 'fallback_greeting', value: 'I can certainly help you with that. Can you please tell me your name, address, and a good callback number?' },
        { key: 'on_call_alert_simulation', value: 'true' }
      ];
      
      for (const setting of defaultSettings) {
        await dbQuery.run('INSERT INTO settings (key, value) VALUES (?, ?)', [setting.key, setting.value]);
      }
    }

    // Seed technicians
    const techCount = await dbQuery.get('SELECT COUNT(*) as count FROM technicians');
    if (techCount.count === 0) {
      console.log('Seeding technicians...');
      const defaultTechs = [
        { name: 'Alice Smith', phone: '+1 (555) 123-4567', specialty: 'Plumbing Emergency Specialist', is_on_call: 1 },
        { name: 'Bob Johnson', phone: '+1 (555) 234-5678', specialty: 'HVAC Specialist', is_on_call: 0 },
        { name: 'Charlie Davis', phone: '+1 (555) 345-6789', specialty: 'Electrician & Heating Specialist', is_on_call: 1 }
      ];

      for (const tech of defaultTechs) {
        await dbQuery.run(
          'INSERT INTO technicians (name, phone, specialty, is_on_call) VALUES (?, ?, ?, ?)',
          [tech.name, tech.phone, tech.specialty, tech.is_on_call]
        );
      }
    }

    // Seed appointments
    const apptCount = await dbQuery.get('SELECT COUNT(*) as count FROM appointments');
    if (apptCount.count === 0) {
      console.log('Seeding appointments...');
      const defaultAppts = [
        {
          customer_name: 'John Doe',
          phone_number: '+1 (555) 987-6543',
          address: '123 Main St, Springfield',
          slot: '2026-06-22 10:00 - 12:00',
          details: 'Routine drain cleaning service'
        },
        {
          customer_name: 'Jane Smith',
          phone_number: '+1 (555) 876-5432',
          address: '456 Elm St, Springfield',
          slot: '2026-06-22 14:00 - 16:00',
          details: 'AC unit not blowing cold air'
        }
      ];

      for (const appt of defaultAppts) {
        await dbQuery.run(
          'INSERT INTO appointments (customer_name, phone_number, address, slot, details) VALUES (?, ?, ?, ?, ?)',
          [appt.customer_name, appt.phone_number, appt.address, appt.slot, appt.details]
        );
      }
    }

    // Seed call logs
    const logsCount = await dbQuery.get('SELECT COUNT(*) as count FROM call_logs');
    if (logsCount.count === 0) {
      console.log('Seeding call logs...');
      const defaultLogs = [
        {
          caller_name: 'John Doe',
          callback_number: '+1 (555) 987-6543',
          service_address: '123 Main St, Springfield',
          category: 'Standard',
          transcript: 'Sam: Thank you for calling Apex Plumbing and HVAC... John: Hello, I would like to book a routine drain cleaning. Sam: I can help you with that. Can you please give me your name, address, and callback number? John: Sure, my name is John Doe, address is 123 Main St, Springfield, phone is 555-987-6543. Sam: Thank you. We have available slots tomorrow at 10 AM or 2 PM. John: 10 AM works for me. Sam: Excellent, you are scheduled for tomorrow at 10:00 AM.',
          summary: 'Caller requested routine drain cleaning. Scheduled appointment for 2026-06-22 10:00 - 12:00.',
          status: 'Completed',
          booked_slot: '2026-06-22 10:00 - 12:00'
        },
        {
          caller_name: 'Sarah Connor',
          callback_number: '+1 (555) 111-2222',
          service_address: '789 Oak Ave, Hillsboro',
          category: 'Emergency',
          transcript: 'Sam: Thank you for calling Apex Plumbing and HVAC... Sarah: Help! My basement is flooding right now! There is water spraying everywhere! Sam: Oh dear, that is definitely an emergency. I am going to dispatch our on-call technician Alice Smith to you immediately. Can you verify your callback number is 555-111-2222 and your address is 789 Oak Ave, Hillsboro? Sarah: Yes, yes! Please hurry! Sam: Alice has been notified and is on her way.',
          summary: 'Emergency flooding in basement. Escalated to on-call technician Alice Smith.',
          status: 'Escalated',
          booked_slot: null
        }
      ];

      for (const log of defaultLogs) {
        await dbQuery.run(
          'INSERT INTO call_logs (caller_name, callback_number, service_address, category, transcript, summary, status, booked_slot) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [log.caller_name, log.callback_number, log.service_address, log.category, log.transcript, log.summary, log.status, log.booked_slot]
        );
      }
    }

    console.log('SQLite Database schema initialized and seeded successfully.');
  } catch (err) {
    console.error('Error initializing database schema:', err);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  initDb().then(() => {
    process.exit(0);
  });
}

module.exports = initDb;
