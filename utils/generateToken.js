const jwt = require('jsonwebtoken');

module.exports = (userId, centerId) => {
  return jwt.sign(
    {
      sub: userId,
      center: centerId
    },
    process.env.JWT_SECRET,
    { expiresIn: "8h" }
  );
};