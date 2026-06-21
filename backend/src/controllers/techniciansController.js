const { dbQuery } = require('../db/connection');

exports.getTechnicians = async (req, res) => {
  try {
    const technicians = await dbQuery.all('SELECT * FROM technicians');
    res.json({ success: true, technicians });
  } catch (err) {
    console.error('Error getting technicians:', err);
    res.status(500).json({ success: false, error: 'Failed to retrieve technicians' });
  }
};

exports.addTechnician = async (req, res) => {
  const { name, phone, specialty, is_on_call } = req.body;

  if (!name || !phone) {
    return res.status(400).json({ success: false, error: 'Name and phone are required' });
  }

  try {
    const result = await dbQuery.run(
      'INSERT INTO technicians (name, phone, specialty, is_on_call) VALUES (?, ?, ?, ?)',
      [name, phone, specialty || '', is_on_call ? 1 : 0]
    );
    res.json({
      success: true,
      technician: { id: result.id, name, phone, specialty: specialty || '', is_on_call: is_on_call ? 1 : 0 }
    });
  } catch (err) {
    console.error('Error adding technician:', err);
    res.status(500).json({ success: false, error: 'Failed to add technician' });
  }
};

exports.updateTechnician = async (req, res) => {
  const { id } = req.params;
  const { name, phone, specialty, is_on_call } = req.body;

  if (!name || !phone) {
    return res.status(400).json({ success: false, error: 'Name and phone are required' });
  }

  try {
    const result = await dbQuery.run(
      'UPDATE technicians SET name = ?, phone = ?, specialty = ?, is_on_call = ? WHERE id = ?',
      [name, phone, specialty || '', is_on_call ? 1 : 0, id]
    );
    
    if (result.changes === 0) {
      return res.status(404).json({ success: false, error: 'Technician not found' });
    }
    
    res.json({
      success: true,
      technician: { id: Number(id), name, phone, specialty: specialty || '', is_on_call: is_on_call ? 1 : 0 }
    });
  } catch (err) {
    console.error('Error updating technician:', err);
    res.status(500).json({ success: false, error: 'Failed to update technician' });
  }
};

exports.deleteTechnician = async (req, res) => {
  const { id } = req.params;

  try {
    const result = await dbQuery.run('DELETE FROM technicians WHERE id = ?', [id]);
    
    if (result.changes === 0) {
      return res.status(404).json({ success: false, error: 'Technician not found' });
    }
    
    res.json({ success: true, message: 'Technician deleted successfully' });
  } catch (err) {
    console.error('Error deleting technician:', err);
    res.status(500).json({ success: false, error: 'Failed to delete technician' });
  }
};
