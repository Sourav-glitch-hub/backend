const express = require('express');
const { param } = require('express-validator');
const { addFavourite, removeFavourite, getMyFavourites } = require('../controllers/favouriteController');
const validate = require('../middleware/validate');
const protect = require('../middleware/auth');
const authorize = require('../middleware/role');

const router = express.Router();

router.use(protect, authorize('student'));

const listingIdParam = [param('listingId').isMongoId().withMessage('Invalid listing id')];

router.get('/', getMyFavourites);
router.post('/:listingId', listingIdParam, validate, addFavourite);
router.delete('/:listingId', listingIdParam, validate, removeFavourite);

module.exports = router;
