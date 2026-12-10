process.env.PORT ??= '4000';
process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:27017/slotsync-test';
process.env.JWT_SECRET ??= 'slotsync-test-secret-that-is-long-enough-123';
process.env.JWT_EXPIRES_IN ??= '1h';
process.env.CLIENT_ORIGIN ??= 'http://localhost:5173';
process.env.NODE_ENV ??= 'test';
