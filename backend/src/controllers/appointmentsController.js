const { dbQuery } = require('../db/connection');

exports.getAppointments = async (req, res) => {
  try {
    const appointments = await dbQuery.all('SELECT * FROM appointments ORDER BY slot ASC');
    res.json({ success: true, appointments });
  } catch (err) {
    console.error('Error getting appointments:', err);
    res.status(500).json({ success: false, error: 'Failed to retrieve appointments' });
  }
};

exports.addAppointment = async (req, res) => {
  const { customer_name, phone_number, address, slot, details } = req.body;

  if (!customer_name || !phone_number || !slot) {
    return res.status(400).json({ success: false, error: 'Customer name, phone number, and slot are required' });
  }

  try {
    // Check if slot is already booked (could be custom business logic, let's allow overlapping but we can flag it or prevent it)
    const existing = await dbQuery.get('SELECT id FROM appointments WHERE slot = ?', [slot]);
    if (existing) {
      return res.status(400).json({ success: false, error: 'This slot is already booked' });
    }

    const result = await dbQuery.run(
      'INSERT INTO appointments (customer_name, phone_number, address, slot, details) VALUES (?, ?, ?, ?, ?)',
      [customer_name, phone_number, address || '', slot, details || '']
    );

    res.json({
      success: true,
      appointment: {
        id: result.id,
        customer_name,
        phone_number,
        address: address || '',
        slot,
        details: details || '',
        created_at: new Date().toISOString()
      }
    });
  } catch (err) {
    console.error('Error adding appointment:', err);
    res.status(500).json({ success: false, error: 'Failed to add appointment' });
  }
};

exports.deleteAppointment = async (req, res) => {
  const { id } = req.params;

  try {
    const result = await dbQuery.run('DELETE FROM appointments WHERE id = ?', [id]);
    
    if (result.changes === 0) {
      return res.status(404).json({ success: false, error: 'Appointment not found' });
    }
    
    res.json({ success: true, message: 'Appointment deleted successfully' });
  } catch (err) {
    console.error('Error deleting appointment:', err);
    res.status(500).json({ success: false, error: 'Failed to delete appointment' });
  }
};
