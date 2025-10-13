const { body, validationResult } = require('express-validator');

// Validation middleware
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

// Registration validation
const registerValidation = [
  body('email').isEmail().normalizeEmail().withMessage('Please provide a valid email'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('first_name').trim().notEmpty().withMessage('First name is required'),
  body('last_name').trim().notEmpty().withMessage('Last name is required'),
  body('role').optional().isIn(['individual', 'business_owner', 'employee', 'admin']).withMessage('Invalid role'),
];

// Login validation
const loginValidation = [
  body('email').isEmail().normalizeEmail().withMessage('Please provide a valid email'),
  body('password').notEmpty().withMessage('Password is required'),
];

// Company creation validation
const companyValidation = [
  body('name').trim().notEmpty().withMessage('Company name is required'),
  body('industry').optional().trim(),
  body('description').optional().trim(),
];

// Post creation validation
const postValidation = [
  body('content').trim().notEmpty().withMessage('Post content is required'),
];

// Contact creation validation
const contactValidation = [
  body('name').trim().notEmpty().withMessage('Contact name is required'),
  body('email').optional().isEmail().withMessage('Please provide a valid email'),
];

module.exports = {
  validate,
  registerValidation,
  loginValidation,
  companyValidation,
  postValidation,
  contactValidation
};
