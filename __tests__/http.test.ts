/* The API client: unwraps { success, data }, refreshes an mockExpired token once, signs out when the server refuses. */
const mockStore: { session: null | { accessToken: string; refreshToken: string; user: { id: string } } } = { session: null };
const mockExpired = jest.fn();

jest.mock('../src/api/session', () => ({
  loadSession: jest.fn(async () => mockStore.session),
  updateSession: jest.fn(async (patch: object) => {
    mockStore.session = { ...mockStore.session!, ...patch };
  }),
  clearSession: jest.fn(async () => {
    mockStore.session = null;
  }),
  notifySessionExpired: () => mockExpired(),
}));

import { ApiError, get } from '../src/api/http';

type Reply = { status: number; body?: unknown };
function respond({ status, body }: Reply) {
  const text = body === undefined ? '' : JSON.stringify(body);
  return { status, ok: status >= 200 && status < 300, headers: { get: () => 'application/json' }, text: async () => text };
}

const fetchMock = jest.fn();
(globalThis as unknown as { fetch: typeof fetchMock }).fetch = fetchMock;

beforeEach(() => {
  fetchMock.mockReset();
  mockExpired.mockReset();
  mockStore.session = { accessToken: 'old', refreshToken: 'r1', user: { id: 'u1' } };
});

const authOf = (call: unknown[]) => ((call[1] as { headers: Record<string, string> }).headers.Authorization);

it('returns the data of the API envelope and sends the token', async () => {
  fetchMock.mockResolvedValueOnce(respond({ status: 200, body: { success: true, message: 'ok', data: { n: 1 } } }));
  await expect(get('/api/learn/me')).resolves.toEqual({ n: 1 });
  expect(authOf(fetchMock.mock.calls[0])).toBe('Bearer old');
});

it('refreshes an mockExpired token once and repeats the request', async () => {
  fetchMock
    .mockResolvedValueOnce(respond({ status: 401 }))
    .mockResolvedValueOnce(respond({ status: 200, body: { accessToken: 'new', refreshToken: 'r2', accessTokenExpiresAtUtc: '2030-01-01T00:00:00Z' } }))
    .mockResolvedValueOnce(respond({ status: 200, body: { success: true, data: [1, 2] } }));
  await expect(get('/api/learn/courses')).resolves.toEqual([1, 2]);
  expect(fetchMock.mock.calls[1][0]).toMatch(/\/api\/v1\/auth\/refresh$/);
  expect(authOf(fetchMock.mock.calls[2])).toBe('Bearer new');
  expect(mockStore.session?.refreshToken).toBe('r2');
  expect(mockExpired).not.toHaveBeenCalled();
});

it('shares one refresh between requests that expire together', async () => {
  let refreshCalls = 0;
  fetchMock.mockImplementation(async (url: string, init: { headers: Record<string, string> }) => {
    if (url.endsWith('/api/v1/auth/refresh')) {
      refreshCalls++;
      return respond({ status: 200, body: { accessToken: 'new', refreshToken: 'r2', accessTokenExpiresAtUtc: '2030-01-01T00:00:00Z' } });
    }
    return init.headers.Authorization === 'Bearer new' ? respond({ status: 200, body: { success: true, data: 'ok' } }) : respond({ status: 401 });
  });
  await expect(Promise.all([get('/a'), get('/b'), get('/c')])).resolves.toEqual(['ok', 'ok', 'ok']);
  expect(refreshCalls).toBe(1);
});

it('signs out when the server refuses the refresh (signed out elsewhere, password changed)', async () => {
  fetchMock
    .mockResolvedValueOnce(respond({ status: 401 }))
    .mockResolvedValueOnce(respond({ status: 403, body: { success: false, message: 'Session revoked' } }))
    .mockResolvedValueOnce(respond({ status: 401 }));
  await expect(get('/api/learn/me')).rejects.toBeInstanceOf(ApiError);
  expect(mockStore.session).toBeNull();
  expect(mockExpired).toHaveBeenCalled();
});

it('keeps the session when offline and says so', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
  await expect(get('/api/learn/me')).rejects.toMatchObject({ status: 0, message: expect.stringMatching(/internet/i) });
  expect(mockStore.session).not.toBeNull();
  expect(mockExpired).not.toHaveBeenCalled();
});

it('shows the first validation message of the API', async () => {
  fetchMock.mockResolvedValueOnce(respond({ status: 400, body: { success: false, message: 'Invalid', errors: { Phone: ['Enter the country code first.'] } } }));
  await expect(get('/api/x')).rejects.toMatchObject({ status: 400, message: 'Enter the country code first.' });
});
