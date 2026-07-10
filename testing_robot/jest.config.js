export default {
  rootDir: '..',
  transform: {},
  testEnvironment: 'node',
  collectCoverage: true,
  coverageDirectory: 'testing_robot/coverage_report',
  coverageReporters: ['json', 'lcov', 'text', 'clover', 'html'],
  collectCoverageFrom: [
    'auth-service/**/*.js',
    'complaint-service/**/*.js',
    'api-gateway/**/*.js',
    '!**/node_modules/**',
    '!**/config/**',
    '!**/models/**'
  ],
  moduleNameMapper: {
    '^mongoose$': '<rootDir>/testing_robot/node_modules/mongoose',
    '^http-proxy-middleware$': '<rootDir>/testing_robot/node_modules/http-proxy-middleware'
  },
  testMatch: [
    '<rootDir>/testing_robot/unit/**/*.test.js',
    '<rootDir>/testing_robot/integration/**/*.test.js'
  ]
};
