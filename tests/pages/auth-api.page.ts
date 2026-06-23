import { APIRequestContext } from '@playwright/test';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  success?: boolean;
  message?: string;
  user?: {
    id: number;
    email: string;
    status: string;
  };
  error?: string;
}

export interface HealthResponse {
  status: string;
  timestamp: string;
}

export class AuthApiPage {
  private apiContext: APIRequestContext;
  private baseUrl: string;

  constructor(apiContext: APIRequestContext, baseUrl: string = 'http://localhost:3000') {
    this.apiContext = apiContext;
    this.baseUrl = baseUrl;
  }

  async healthCheck(): Promise<{ status: number; body: HealthResponse }> {
    const response = await this.apiContext.get(`${this.baseUrl}/health`);
    const body = (await response.json()) as HealthResponse;
    return { status: response.status(), body };
  }

  async login(credentials: LoginRequest): Promise<{ status: number; body: LoginResponse }> {
    const response = await this.apiContext.post(`${this.baseUrl}/login`, {
      data: credentials,
    });
    const body = (await response.json()) as LoginResponse;
    return { status: response.status(), body };
  }

  async loginMissingEmail(password: string): Promise<{ status: number; body: LoginResponse }> {
    const response = await this.apiContext.post(`${this.baseUrl}/login`, {
      data: { password },
    });
    const body = (await response.json()) as LoginResponse;
    return { status: response.status(), body };
  }

  async loginMissingPassword(email: string): Promise<{ status: number; body: LoginResponse }> {
    const response = await this.apiContext.post(`${this.baseUrl}/login`, {
      data: { email },
    });
    const body = (await response.json()) as LoginResponse;
    return { status: response.status(), body };
  }

  async loginEmptyCredentials(): Promise<{ status: number; body: LoginResponse }> {
    const response = await this.apiContext.post(`${this.baseUrl}/login`, {
      data: { email: '', password: '' },
    });
    const body = (await response.json()) as LoginResponse;
    return { status: response.status(), body };
  }

  async loginNullCredentials(): Promise<{ status: number; body: LoginResponse }> {
    const response = await this.apiContext.post(`${this.baseUrl}/login`, {
      data: { email: null, password: null },
    });
    const body = (await response.json()) as LoginResponse;
    return { status: response.status(), body };
  }

  async loginWithLongInput(
    email: string = 'a'.repeat(1000),
    password: string = 'b'.repeat(1000)
  ): Promise<{ status: number; body: LoginResponse }> {
    const response = await this.apiContext.post(`${this.baseUrl}/login`, {
      data: { email, password },
    });
    const body = (await response.json()) as LoginResponse;
    return { status: response.status(), body };
  }

  async loginWithSQLInjection(): Promise<{ status: number; body: LoginResponse }> {
    const response = await this.apiContext.post(`${this.baseUrl}/login`, {
      data: {
        email: "' OR '1'='1",
        password: "' OR '1'='1",
      },
    });
    const body = (await response.json()) as LoginResponse;
    return { status: response.status(), body };
  }

  async loginWithSpecialCharacters(
    email: string = 'test+special@test.com',
    password: string = '!@#$%^&*()'
  ): Promise<{ status: number; body: LoginResponse }> {
    const response = await this.apiContext.post(`${this.baseUrl}/login`, {
      data: { email, password },
    });
    const body = (await response.json()) as LoginResponse;
    return { status: response.status(), body };
  }

  async loginWithWhitespace(): Promise<{ status: number; body: LoginResponse }> {
    const response = await this.apiContext.post(`${this.baseUrl}/login`, {
      data: { email: ' test@test.com ', password: ' password123 ' },
    });
    const body = (await response.json()) as LoginResponse;
    return { status: response.status(), body };
  }
}
