const { dbQuery } = require('../db/connection');

exports.getSettings = async (req, res) => {
  try {
    const rows = await dbQuery.all('SELECT key, value FROM settings');
    // Format as a simple key-value object
    const settings = rows.reduce((acc, row) => {
      acc[row.key] = row.value;
      return acc;
    }, {});
    
    res.json({ success: true, settings });
  } catch (err) {
    console.error('Error getting settings:', err);
    res.status(500).json({ success: false, error: 'Failed to retrieve settings' });
  }
};

exports.updateSetting = async (req, res) => {
  const { key, value } = req.body;
  
  if (!key || value === undefined) {
    return res.status(400).json({ success: false, error: 'Key and value are required' });
  }

  try {
    // Insert or replace setting
    await dbQuery.run(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = ?',
      [key, value, value]
    );
    res.json({ success: true, message: `Setting ${key} updated successfully` });
  } catch (err) {
    console.error(`Error updating setting ${key}:`, err);
    res.status(500).json({ success: false, error: 'Failed to update setting' });
  }
};

exports.updateBulkSettings = async (req, res) => {
  const { settings } = req.body; // Expecting an object { key1: val1, key2: val2 }

  if (!settings || typeof settings !== 'object') {
    return res.status(400).json({ success: false, error: 'Settings object is required' });
  }

  try {
    for (const [key, value] of Object.entries(settings)) {
      await dbQuery.run(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = ?',
        [key, value, value]
      );
    }
    res.json({ success: true, message: 'Settings updated successfully' });
  } catch (err) {
    console.error('Error batch updating settings:', err);
    res.status(500).json({ success: false, error: 'Failed to batch update settings' });
  }
};
