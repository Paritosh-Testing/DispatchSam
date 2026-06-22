const { dbQuery } = require('../db/connection');

exports.getCallLogs = async (req, res) => {
  try {
    const callLogs = await dbQuery.all('SELECT * FROM call_logs ORDER BY timestamp DESC');
    res.json({ success: true, callLogs });
  } catch (err) {
    console.error('Error getting call logs:', err);
    res.status(500).json({ success: false, error: 'Failed to retrieve call logs' });
  }
};

exports.getCallLog = async (req, res) => {
  const { id } = req.params;
  try {
    const callLog = await dbQuery.get('SELECT * FROM call_logs WHERE id = ?', [id]);
    if (!callLog) {
      return res.status(404).json({ success: false, error: 'Call log not found' });
    }
    res.json({ success: true, callLog });
  } catch (err) {
    console.error('Error getting call log:', err);
    res.status(500).json({ success: false, error: 'Failed to retrieve call log' });
  }
};

exports.addCallLog = async (req, res) => {
  const {
    caller_name,
    callback_number,
    service_address,
    category,
    transcript,
    summary,
    status,
    booked_slot
  } = req.body;

  try {
    const result = await dbQuery.run(
      `INSERT INTO call_logs 
       (caller_name, callback_number, service_address, category, transcript, summary, status, booked_slot) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        caller_name || '',
        callback_number || '',
        service_address || '',
        category || 'Unknown',
        transcript || '',
        summary || '',
        status || 'In-Progress',
        booked_slot || null
      ]
    );

    // Get the newly created log
    const newLog = await dbQuery.get('SELECT * FROM call_logs WHERE id = ?', [result.id]);

    // Broadcast update via WebSocket if available
    if (global.broadcastCallLogUpdate) {
      global.broadcastCallLogUpdate(newLog);
    }

    res.json({ success: true, callLog: newLog });
  } catch (err) {
    console.error('Error adding call log:', err);
    res.status(500).json({ success: false, error: 'Failed to add call log' });
  }
};

exports.updateCallLog = async (req, res) => {
  const { id } = req.params;
  const {
    caller_name,
    callback_number,
    service_address,
    category,
    transcript,
    summary,
    status,
    booked_slot
  } = req.body;

  try {
    const result = await dbQuery.run(
      `UPDATE call_logs SET 
       caller_name = COALESCE(?, caller_name),
       callback_number = COALESCE(?, callback_number),
       service_address = COALESCE(?, service_address),
       category = COALESCE(?, category),
       transcript = COALESCE(?, transcript),
       summary = COALESCE(?, summary),
       status = COALESCE(?, status),
       booked_slot = ? 
       WHERE id = ?`,
      [
        caller_name,
        callback_number,
        service_address,
        category,
        transcript,
        summary,
        status,
        booked_slot || null,
        id
      ]
    );

    if (result.changes === 0) {
      return res.status(404).json({ success: false, error: 'Call log not found' });
    }

    const updatedLog = await dbQuery.get('SELECT * FROM call_logs WHERE id = ?', [id]);

    // Broadcast update via WebSocket if available
    if (global.broadcastCallLogUpdate) {
      global.broadcastCallLogUpdate(updatedLog);
    }

    res.json({ success: true, callLog: updatedLog });
  } catch (err) {
    console.error('Error updating call log:', err);
    res.status(500).json({ success: false, error: 'Failed to update call log' });
  }
};

exports.deleteCallLog = async (req, res) => {
  const { id } = req.params;

  try {
    const result = await dbQuery.run('DELETE FROM call_logs WHERE id = ?', [id]);
    
    if (result.changes === 0) {
      return res.status(404).json({ success: false, error: 'Call log not found' });
    }
    
    res.json({ success: true, message: 'Call log deleted successfully' });
  } catch (err) {
    console.error('Error deleting call log:', err);
    res.status(500).json({ success: false, error: 'Failed to delete call log' });
  }
};

const receptionistService = require('../services/receptionistService');

exports.converseWithSam = async (req, res) => {
  const { sessionId, message } = req.body;

  if (!sessionId || message === undefined) {
    return res.status(400).json({ success: false, error: 'sessionId and message are required' });
  }

  try {
    const result = await receptionistService.processMessage(sessionId, message);
    res.json({
      success: true,
      reply: result.reply,
      session: result.session
    });
  } catch (err) {
    console.error('Error during Sam conversation:', err);
    res.status(500).json({ success: false, error: 'Conversation processing failed' });
  }
};
