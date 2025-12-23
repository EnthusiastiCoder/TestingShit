module.exports = (req, res, next) => {
  req.centerId = req.user.center._id.toString();
  next();
};