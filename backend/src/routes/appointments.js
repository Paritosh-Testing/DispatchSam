const express = require('express');
const router = express.Router();
const appointmentsController = require('../controllers/appointmentsController');

router.get('/', appointmentsController.getAppointments);
router.post('/', appointmentsController.addAppointment);
router.delete('/:id', appointmentsController.deleteAppointment);

module.exports = router;
