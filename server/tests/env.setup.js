process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-123';
process.env.MONGO_URI = 'mongodb://placeholder/unused';
process.env.BCRYPT_ROUNDS = '4';
process.env.STORAGE_DIR = `/tmp/dealroom-test-storage-${process.pid}`;