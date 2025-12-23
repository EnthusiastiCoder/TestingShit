const jwt = require('jsonwebtoken');
const Receptionist = require('../models/Receptionist');

module.exports = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer "))
    return res.status(401).json({ message: "Not authorized" });

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await Receptionist.findById(decoded.sub).populate('center');
    if (!req.user) return res.status(401).json({ message: "Invalid user" });
    next();
  } catch (err) {
    return res.status(401).json({ message: "Invalid token" });
  }
};