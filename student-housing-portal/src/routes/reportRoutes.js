const express = require('express');
const { createReport, getMyReports } = require('../controllers/reportController');
const { createReportValidator } = require('../validators/reportValidator');
const validate = require('../middleware/validate');
const protect = require('../middleware/auth');
const authorize = require('../middleware/role');

const router = express.Router();

router.use(protect, authorize('student'));

router.post('/', createReportValidator, validate, createReport);
router.get('/my-reports', getMyReports);

module.exports = router;
