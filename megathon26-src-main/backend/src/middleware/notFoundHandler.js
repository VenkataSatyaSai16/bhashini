export const notFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    error: 'NOT_FOUND',
    message: `API endpoint '${req.method} ${req.originalUrl}' does not exist`
  });
};

