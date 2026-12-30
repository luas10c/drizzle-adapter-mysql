import { defineConfig } from 'jest'

export default defineConfig({
  collectCoverageFrom: [
    '<rootDir>/src/**/*.ts',
    '!<rootDir>/src/**/index.ts',
    '!<rootDir>/src/cli.ts',
    '!<rootDir>/src/register.ts'
  ],
  coverageThreshold: {
    global: {
      branches: 100,
      functions: 100,
      lines: 100,
      statements: 100
    }
  },
  setupFilesAfterEnv: ['<rootDir>/tests/setup.ts'],
  moduleNameMapper: {
    '^#/(.+)\\.js$': '<rootDir>/src/$1',
    '^#/(.+)$': '<rootDir>/src/$1',
    '^(\\.{1,2}/.*)\\.js$': '$1'
  },
  transform: {
    '^.+\\.(t|j)sx?$': ['@oxsun/jest', { jsc: { paths: { './#': ['./src/*'] } }, sourcemap: false }]
  }
})
