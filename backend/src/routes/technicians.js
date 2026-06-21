const express = require('express');
const router = express.Router();
const techniciansController = require('../controllers/techniciansController');

router.get('/', techniciansController.getTechnicians);
router.post('/', techniciansController.addTechnician);
router.put('/:id', techniciansController.updateTechnician);
router.delete('/:id', techniciansController.deleteTechnician);

module.exports = router;
