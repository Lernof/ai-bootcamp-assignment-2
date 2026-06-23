# AuthService API Automation Tests

## Overview

This test suite provides comprehensive API automation tests for the AuthService backend using **Playwright** with the **Page Object Pattern**. The tests cover all scenarios described in the main README and validate the authentication system's behavior, edge cases, and security measures.

## Test Coverage

### Scenario 1: Health Check
- Verify health endpoint returns 200 OK with status "ok"
- Validate timestamp format is ISO 8601

### Scenario 2: Successful Authentication Flow
- Login with valid credentials (test@test.com)
- Login with admin credentials
- Validate user object structure and data

### Scenario 3: Blocked User Detection
- Return 403 Forbidden for blocked users
- Ensure no user data is exposed for blocked accounts
- Verify status check occurs even with correct password

### Scenario 4: Invalid Credentials
- Return 401 for wrong passwords
- Ensure password validation is case-sensitive
- Verify no user data is exposed on failed attempts
- Test multiple wrong password attempts

### Scenario 5: Non-existent User
- Return 401 for non-existent users
- Validate that error messages don't reveal user existence (same as wrong password)
- Ensure no user data leakage

### Scenario 6: Missing Credentials
- Return 400 Bad Request when email is missing
- Return 400 when password is missing
- Handle empty and null credentials

### Scenario 7: Edge Cases
- Handle very long input gracefully
- Protect against SQL injection attempts
- Handle special characters in credentials
- Handle whitespace in input
- Process empty request bodies
- Handle malformed JSON

### Scenario 8: Response Structure Validation
- Validate success response structure (success, message, user)
- Validate error response structure
- Verify correct HTTP status codes (200, 401, 403, 404)

### Scenario 9: Case Sensitivity
- Email handling (case sensitivity based on system)
- Password case sensitivity validation

### Scenario 10: Concurrent Requests
- Handle multiple concurrent successful logins
- Handle mixed concurrent requests (success, failure, blocked, not found)

## Project Structure

```
tests/
├── auth.spec.ts          # Main test suite with inline page object pattern
├── pages/
│   └── auth-api.page.ts  # Reusable page object class for API interactions
└── README.md             # This file
```

## Page Object Pattern Implementation

The tests use the **Page Object Model (POM)** pattern with an `AuthApiPage` class that encapsulates all API interactions:

```typescript
class AuthApiPage {
  async healthCheck()
  async login(credentials)
  async loginMissingEmail(password)
  async loginMissingPassword(email)
  async loginEmptyCredentials()
  async loginNullCredentials()
  async loginWithLongInput(email, password)
  async loginWithSQLInjection()
  async loginWithSpecialCharacters(email, password)
  async loginWithWhitespace()
}
```

### Benefits of Page Object Pattern

- **Maintainability**: All API logic centralized in one place
- **Reusability**: Methods can be reused across multiple tests
- **Readability**: Tests focus on behavior, not implementation
- **Scalability**: Easy to add new test methods and scenarios
- **Reduced Duplication**: Common operations defined once

## Running Tests

### Prerequisites

Ensure the server is running:
```bash
npm run dev
```

Or let Playwright start it automatically (configured in `playwright.config.ts`)

### Run All Tests
```bash
npm test
```

### Run Tests in Headed Mode (See Browser)
```bash
npm run test:headed
```

### Run Tests in Debug Mode
```bash
npm run test:debug
```

### Run Tests with UI
```bash
npm run test:ui
```

### Run Specific Test File
```bash
npx playwright test tests/auth.spec.ts
```

### Run Specific Test by Name
```bash
npx playwright test --grep "should successfully login"
```

## Test Results

All 34 tests should pass successfully:

```
34 passed (1.5s)
```

### Test Breakdown

- **Scenario 1 - Health Check**: 2 tests
- **Scenario 2 - Successful Authentication**: 3 tests
- **Scenario 3 - Blocked User Detection**: 3 tests
- **Scenario 4 - Invalid Credentials**: 5 tests
- **Scenario 5 - Non-existent User**: 3 tests
- **Scenario 6 - Missing Credentials**: 4 tests
- **Scenario 7 - Edge Cases**: 6 tests
- **Scenario 8 - Response Structure Validation**: 4 tests
- **Scenario 9 - Case Sensitivity**: 2 tests
- **Scenario 10 - Concurrent Requests**: 2 tests

## Configuration

### playwright.config.ts

- **Test Directory**: `./tests`
- **Base URL**: `http://localhost:3000` (configurable via `API_URL` env var)
- **Browsers**: Chromium
- **Web Server**: Automatically starts `npm run dev`
- **Reports**: HTML report generated in `playwright-report/`
- **Trace**: Enabled on first retry for debugging

## Key Test Features

### Response Validation
Tests validate:
- HTTP status codes (200, 400, 401, 403, 404)
- Response body structure
- Error messages
- Data types and formats

### Security Testing
Tests verify:
- SQL injection protection
- User enumeration prevention
- Password case sensitivity
- Credential validation
- Input sanitization

### Edge Case Handling
Tests cover:
- Empty strings
- Null values
- Missing fields
- Very long inputs
- Special characters
- Whitespace handling
- Concurrent requests

### Data Integrity
Tests ensure:
- Correct user information is returned
- No sensitive data leakage
- Consistent error messages
- Proper user status validation

## Test Data

The tests use pre-populated test accounts:

- **test@test.com** (password: `password123`, status: `active`)
- **blocked@test.com** (password: `password123`, status: `blocked`)
- **admin@test.com** (password: `adminpass`, status: `active`)

Initialize the database with:
```bash
npm run init-db
```

## Environment Variables

- `API_URL`: Base URL for API (default: `http://localhost:3000`)

Set via command line:
```bash
API_URL=https://api.example.com npm test
```

## Debugging

### View HTML Report
```bash
npx playwright show-report
```

### Use Debug Mode
```bash
npm run test:debug
```

### View Trace Files
```bash
npx playwright show-trace test-results/trace.zip
```

## CI/CD Integration

The tests are configured for CI/CD environments:
- Retries enabled on CI
- Single worker on CI (sequential execution)
- Parallel execution locally (5 workers)

For GitHub Actions or similar:
```bash
CI=true npm test
```

## Extending the Tests

To add new tests:

1. Create a new test case in `auth.spec.ts`
2. Use the `AuthApiPage` class for API interactions
3. Follow existing test naming conventions
4. Organize tests by scenario using `test.describe()`

Example:

```typescript
test.describe('New Scenario', () => {
  test('should verify new behavior', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);
    const { status, body } = await authApiPage.login({
      email: 'test@test.com',
      password: 'password123',
    });

    expect(status).toBe(200);
    expect(body.success).toBe(true);
  });
});
```

## Common Issues

### Server Not Starting
**Issue**: Tests timeout waiting for server to start
**Solution**: 
- Ensure port 3000 is not in use: `lsof -i :3000`
- Check `npm run dev` works manually
- Increase timeout in `playwright.config.ts`

### Database Errors
**Issue**: Tests fail with database connection errors
**Solution**:
- Run `npm run init-db` to initialize database
- Ensure `database.sqlite` file has write permissions
- Check logs in `logs/app.log`

### Import Errors
**Issue**: TypeScript import errors in tests
**Solution**:
- Ensure `tsconfig.json` includes test files
- Clear node_modules: `rm -rf node_modules && npm install`
- Check TypeScript version compatibility

## Best Practices

1. **Use Page Objects**: Encapsulate API logic in page objects
2. **Clear Test Names**: Describe what is being tested
3. **Arrange-Act-Assert**: Follow AAA pattern
4. **Error Messages**: Include meaningful expectations
5. **Data Isolation**: Each test should be independent
6. **Cleanup**: Properly dispose of API contexts

## Resources

- [Playwright Documentation](https://playwright.dev/)
- [Page Object Model](https://playwright.dev/docs/pom)
- [API Testing Guide](https://playwright.dev/docs/api-testing)
- [Test Configuration](https://playwright.dev/docs/test-configuration)

## Support

For issues or improvements to the test suite, refer to the main README.md or contact the QA Training Team.

---

**Happy Testing! 🎯**
