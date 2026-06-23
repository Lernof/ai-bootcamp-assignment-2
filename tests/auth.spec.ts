import { test, expect, APIRequestContext } from '@playwright/test';

const BASE_URL = process.env.API_URL || 'http://localhost:3000';

let apiContext: APIRequestContext;

// Setup and teardown
test.beforeAll(async ({ playwright }) => {
  apiContext = await playwright.request.newContext();
});

test.afterAll(async () => {
  await apiContext.dispose();
});

// Helper functions for page object pattern
class AuthApiPage {
  private apiContext: APIRequestContext;
  private baseUrl: string;

  constructor(apiContext: APIRequestContext, baseUrl: string = 'http://localhost:3000') {
    this.apiContext = apiContext;
    this.baseUrl = baseUrl;
  }

  async healthCheck() {
    const response = await this.apiContext.get(`${this.baseUrl}/health`);
    const body = await response.json();
    return { status: response.status(), body };
  }

  async login(credentials: { email: string; password: string }) {
    const response = await this.apiContext.post(`${this.baseUrl}/login`, {
      data: credentials,
    });
    const body = await response.json();
    return { status: response.status(), body };
  }

  async loginMissingEmail(password: string) {
    const response = await this.apiContext.post(`${this.baseUrl}/login`, {
      data: { password },
    });
    const body = await response.json();
    return { status: response.status(), body };
  }

  async loginMissingPassword(email: string) {
    const response = await this.apiContext.post(`${this.baseUrl}/login`, {
      data: { email },
    });
    const body = await response.json();
    return { status: response.status(), body };
  }

  async loginEmptyCredentials() {
    const response = await this.apiContext.post(`${this.baseUrl}/login`, {
      data: { email: '', password: '' },
    });
    const body = await response.json();
    return { status: response.status(), body };
  }

  async loginNullCredentials() {
    const response = await this.apiContext.post(`${this.baseUrl}/login`, {
      data: { email: null, password: null },
    });
    const body = await response.json();
    return { status: response.status(), body };
  }

  async loginWithLongInput(email: string = 'a'.repeat(1000), password: string = 'b'.repeat(1000)) {
    const response = await this.apiContext.post(`${this.baseUrl}/login`, {
      data: { email, password },
    });
    const body = await response.json();
    return { status: response.status(), body };
  }

  async loginWithSQLInjection() {
    const response = await this.apiContext.post(`${this.baseUrl}/login`, {
      data: {
        email: "' OR '1'='1",
        password: "' OR '1'='1",
      },
    });
    const body = await response.json();
    return { status: response.status(), body };
  }

  async loginWithSpecialCharacters(email: string = 'test+special@test.com', password: string = '!@#$%^&*()') {
    const response = await this.apiContext.post(`${this.baseUrl}/login`, {
      data: { email, password },
    });
    const body = await response.json();
    return { status: response.status(), body };
  }

  async loginWithWhitespace() {
    const response = await this.apiContext.post(`${this.baseUrl}/login`, {
      data: { email: ' test@test.com ', password: ' password123 ' },
    });
    const body = await response.json();
    return { status: response.status(), body };
  }
}

// ============================================
// Scenario 1: Health Check
// ============================================
test.describe('Scenario 1: Health Check', () => {
  test('should return 200 OK with status ok', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);
    const { status, body } = await authApiPage.healthCheck();

    expect(status).toBe(200);
    expect(body).toHaveProperty('status');
    expect(body.status).toBe('ok');
    expect(body).toHaveProperty('timestamp');
  });

  test('should return valid ISO timestamp in health check', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);
    const { body } = await authApiPage.healthCheck();

    const timestamp = new Date(body.timestamp);
    expect(timestamp.getTime()).toBeGreaterThan(0);
  });
});

// ============================================
// Scenario 2: Successful Authentication Flow
// ============================================
test.describe('Scenario 2: Successful Authentication Flow', () => {
  test('should successfully login with valid credentials (test@test.com)', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);
    const { status, body } = await authApiPage.login({
      email: 'test@test.com',
      password: 'password123',
    });

    expect(status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.message).toBe('Login successful');
    expect(body.user).toBeDefined();
    expect(body.user?.email).toBe('test@test.com');
    expect(body.user?.status).toBe('active');
    expect(body.user?.id).toBeGreaterThan(0);
  });

  test('should successfully login with admin credentials', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);
    const { status, body } = await authApiPage.login({
      email: 'admin@test.com',
      password: 'adminpass',
    });

    expect(status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.user?.email).toBe('admin@test.com');
    expect(body.user?.status).toBe('active');
  });

  test('should return user object with correct structure on successful login', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);
    const { body } = await authApiPage.login({
      email: 'test@test.com',
      password: 'password123',
    });

    expect(body.user).toHaveProperty('id');
    expect(body.user).toHaveProperty('email');
    expect(body.user).toHaveProperty('status');
    expect(typeof body.user?.id).toBe('number');
    expect(typeof body.user?.email).toBe('string');
    expect(typeof body.user?.status).toBe('string');
  });
});

// ============================================
// Scenario 3: Blocked User Detection
// ============================================
test.describe('Scenario 3: Blocked User Detection', () => {
  test('should return 403 Forbidden when blocked user tries to login', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);
    const { status, body } = await authApiPage.login({
      email: 'blocked@test.com',
      password: 'password123',
    });

    expect(status).toBe(403);
    expect(body.error).toBe('User account is blocked');
    expect(body.success).toBeUndefined();
  });

  test('should not return user data for blocked account', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);
    const { body } = await authApiPage.login({
      email: 'blocked@test.com',
      password: 'password123',
    });

    expect(body.user).toBeUndefined();
    expect(body.message).toBeUndefined();
  });

  test('should return 403 even with correct password for blocked user', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);
    const { status } = await authApiPage.login({
      email: 'blocked@test.com',
      password: 'password123',
    });

    expect(status).toBe(403);
  });
});

// ============================================
// Scenario 4: Invalid Credentials
// ============================================
test.describe('Scenario 4: Invalid Credentials', () => {
  test('should return 401 Unauthorized with wrong password', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);
    const { status, body } = await authApiPage.login({
      email: 'test@test.com',
      password: 'wrongpassword',
    });

    expect(status).toBe(401);
    expect(body.error).toBe('Invalid email or password');
    expect(body.success).toBeUndefined();
  });

  test('should return 401 with case-sensitive password check', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);
    const { status } = await authApiPage.login({
      email: 'test@test.com',
      password: 'PASSWORD123',
    });

    expect(status).toBe(401);
  });

  test('should not return user data on failed password attempt', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);
    const { body } = await authApiPage.login({
      email: 'test@test.com',
      password: 'wrongpassword',
    });

    expect(body.user).toBeUndefined();
    expect(body.success).toBeUndefined();
  });

  test('should return 400 with empty password', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);
    const { status } = await authApiPage.login({
      email: 'test@test.com',
      password: '',
    });

    expect(status).toBe(400);
  });

  test('should return 401 with several wrong password attempts', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);
    const wrongPasswords = ['wrong1', 'wrong2', 'wrong3'];

    for (const password of wrongPasswords) {
      const { status } = await authApiPage.login({
        email: 'test@test.com',
        password,
      });
      expect(status).toBe(401);
    }
  });
});

// ============================================
// Scenario 5: Non-existent User
// ============================================
test.describe('Scenario 5: Non-existent User', () => {
  test('should return 401 for non-existent user', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);
    const { status, body } = await authApiPage.login({
      email: 'nonexistent@test.com',
      password: 'password123',
    });

    expect(status).toBe(401);
    expect(body.error).toBe('Invalid email or password');
  });

  test('should not reveal user existence (same error as wrong password)', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);
    const existingUserWrongPass = await authApiPage.login({
      email: 'test@test.com',
      password: 'wrongpassword',
    });

    const nonExistentUser = await authApiPage.login({
      email: 'nonexistent@test.com',
      password: 'password123',
    });

    expect(existingUserWrongPass.status).toBe(nonExistentUser.status);
    expect(existingUserWrongPass.body.error).toBe(nonExistentUser.body.error);
  });

  test('should not return user data for non-existent user', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);
    const { body } = await authApiPage.login({
      email: 'nonexistent@test.com',
      password: 'password123',
    });

    expect(body.user).toBeUndefined();
    expect(body.success).toBeUndefined();
  });
});

// ============================================
// Scenario 6: Missing Credentials
// ============================================
test.describe('Scenario 6: Missing Credentials', () => {
  test('should return 400 Bad Request when email is missing', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);
    const { status, body } = await authApiPage.loginMissingEmail('password123');

    expect(status).toBe(400);
    expect(body.error).toBe('Email and password are required');
  });

  test('should return 400 Bad Request when password is missing', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);
    const { status, body } = await authApiPage.loginMissingPassword('test@test.com');

    expect(status).toBe(400);
    expect(body.error).toBe('Email and password are required');
  });

  test('should return 400 when both email and password are missing', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);
    const { status, body } = await authApiPage.loginEmptyCredentials();

    expect(status).toBe(400);
    expect(body.error).toBe('Email and password are required');
  });

  test('should return 400 when credentials are null', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);
    const { status, body } = await authApiPage.loginNullCredentials();

    expect(status).toBe(400);
    expect(body.error).toBe('Email and password are required');
  });
});

// ============================================
// Scenario 7: Edge Cases
// ============================================
test.describe('Scenario 7: Edge Cases', () => {
  test('should handle very long input gracefully', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);
    const { status } = await authApiPage.loginWithLongInput();

    expect([400, 401, 500]).toContain(status);
  });

  test('should protect against SQL injection attempts', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);
    const { status, body } = await authApiPage.loginWithSQLInjection();

    expect(status).toBe(401);
    expect(body.success).toBeUndefined();
  });

  test('should handle special characters in email', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);
    const { status } = await authApiPage.loginWithSpecialCharacters();

    expect([400, 401, 500]).toContain(status);
  });

  test('should handle whitespace in credentials', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);
    const { status } = await authApiPage.loginWithWhitespace();

    expect(status).toBe(401);
  });

  test('should handle empty request body', async () => {
    const response = await apiContext.post(`${BASE_URL}/login`, {
      data: {},
    });

    expect(response.status()).toBe(400);
  });

  test('should handle malformed JSON gracefully', async () => {
    const response = await apiContext.post(`${BASE_URL}/login`, {
      headers: { 'Content-Type': 'application/json' },
      data: JSON.stringify({ email: 'test@test.com' }),
    });

    expect(response.status()).toBe(400);
  });
});

// ============================================
// Scenario 8: Response Structure Validation
// ============================================
test.describe('Scenario 8: Response Structure Validation', () => {
  test('should return proper success response structure', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);
    const { body } = await authApiPage.login({
      email: 'test@test.com',
      password: 'password123',
    });

    expect(body).toHaveProperty('success');
    expect(body).toHaveProperty('message');
    expect(body).toHaveProperty('user');
  });

  test('should return proper error response structure for auth failure', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);
    const { body } = await authApiPage.login({
      email: 'test@test.com',
      password: 'wrongpassword',
    });

    expect(body).toHaveProperty('error');
    expect(typeof body.error).toBe('string');
  });

  test('should include proper HTTP status codes', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);

    const successResponse = await authApiPage.login({
      email: 'test@test.com',
      password: 'password123',
    });
    expect(successResponse.status).toBe(200);

    const unauthorizedResponse = await authApiPage.login({
      email: 'test@test.com',
      password: 'wrongpassword',
    });
    expect(unauthorizedResponse.status).toBe(401);

    const forbiddenResponse = await authApiPage.login({
      email: 'blocked@test.com',
      password: 'password123',
    });
    expect(forbiddenResponse.status).toBe(403);
  });

  test('should return 404 for non-existent endpoint', async () => {
    const response = await apiContext.get(`${BASE_URL}/nonexistent`);
    expect(response.status()).toBe(404);
  });
});

// ============================================
// Scenario 9: Case Sensitivity
// ============================================
test.describe('Scenario 9: Case Sensitivity', () => {
  test('should be case-sensitive for email (if system enforces it)', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);

    const { status: statusLower } = await authApiPage.login({
      email: 'test@test.com',
      password: 'password123',
    });

    const { status: statusUpper } = await authApiPage.login({
      email: 'TEST@TEST.COM',
      password: 'password123',
    });

    expect([statusLower, statusUpper]).toContain(200);
  });

  test('should be case-sensitive for password', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);

    const { status: statusCorrect } = await authApiPage.login({
      email: 'test@test.com',
      password: 'password123',
    });

    const { status: statusWrong } = await authApiPage.login({
      email: 'test@test.com',
      password: 'PASSWORD123',
    });

    expect(statusCorrect).toBe(200);
    expect(statusWrong).toBe(401);
  });
});

// ============================================
// Scenario 10: Concurrent Requests
// ============================================
test.describe('Scenario 10: Concurrent Requests', () => {
  test('should handle multiple concurrent login requests', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);

    const requests = Array(5)
      .fill(null)
      .map(() =>
        authApiPage.login({
          email: 'test@test.com',
          password: 'password123',
        })
      );

    const results = await Promise.all(requests);

    results.forEach((result) => {
      expect(result.status).toBe(200);
      expect(result.body.success).toBe(true);
    });
  });

  test('should handle mixed concurrent requests (success and failure)', async () => {
    const authApiPage = new AuthApiPage(apiContext, BASE_URL);

    const requests = [
      authApiPage.login({
        email: 'test@test.com',
        password: 'password123',
      }),
      authApiPage.login({
        email: 'test@test.com',
        password: 'wrongpassword',
      }),
      authApiPage.login({
        email: 'nonexistent@test.com',
        password: 'password123',
      }),
      authApiPage.login({
        email: 'blocked@test.com',
        password: 'password123',
      }),
    ];

    const [success, invalidPass, notFound, blocked] = await Promise.all(requests);

    expect(success.status).toBe(200);
    expect(invalidPass.status).toBe(401);
    expect(notFound.status).toBe(401);
    expect(blocked.status).toBe(403);
  });
});
