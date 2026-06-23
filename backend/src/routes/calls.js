const express = require('express');
const router = express.Router();
const callsController = require('../controllers/callsController');

router.get('/', callsController.getCallLogs);
router.post('/converse', callsController.converseWithSam);
router.post('/', callsController.addCallLog);
router.get('/:id', callsController.getCallLog);
router.put('/:id', callsController.updateCallLog);
router.delete('/:id', callsController.deleteCallLog);

module.exports = router;
