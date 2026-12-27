import type { Session, SupabaseClient, SupportedStorage, User } from '@supabase/supabase-js';

const LOCAL_SESSION_STORAGE_KEY = 'meritiq-local-db-session';
const BASE_URL = '/api/local-db';

type AuthChangeCallback = (event: string, session: Session | null) => void;

interface StoredLocalSession {
  access_token: string;
  refresh_token: string;
  token_type: 'bearer';
  expires_in: number;
  expires_at: number;
  user: User;
}

interface FilterClause {
  op: 'eq' | 'in';
  column: string;
  value: unknown;
}

interface QueryResult<T = unknown> {
  data: T | null;
  error: { message: string; code?: string } | null;
}

class LocalQueryBuilder implements PromiseLike<QueryResult<any>> {
  private table: string;
  private getToken: () => string | null;
  private action: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
  private selectClause = '*';
  private payload: unknown = null;
  private onConflict?: string;
  private ignoreDuplicates = false;
  private filters: FilterClause[] = [];
  private orderSpec: { column: string; ascending: boolean } | null = null;
  private limitVal: number | null = null;
  private singleMode = false;
  private maybeSingleMode = false;

  constructor(table: string, getToken: () => string | null) {
    this.table = table;
    this.getToken = getToken;
  }

  select(columns = '*') {
    this.selectClause = columns;
    return this;
  }

  insert(values: unknown) {
    this.action = 'insert';
    this.payload = values;
    return this;
  }

  update(values: unknown) {
    this.action = 'update';
    this.payload = values;
    return this;
  }

  upsert(values: unknown, options?: { onConflict?: string; ignoreDuplicates?: boolean }) {
    this.action = 'upsert';
    this.payload = values;
    this.onConflict = options?.onConflict;
    this.ignoreDuplicates = Boolean(options?.ignoreDuplicates);
    return this;
  }

  delete() {
    this.action = 'delete';
    return this;
  }

  eq(column: string, value: unknown) {
    this.filters.push({ op: 'eq', column, value });
    return this;
  }

  in(column: string, values: unknown[]) {
    this.filters.push({ op: 'in', column, value: values });
    return this;
  }

  order(column: string, options?: { ascending?: boolean }) {
    this.orderSpec = { column, ascending: options?.ascending !== false };
    return this;
  }

  limit(count: number) {
    this.limitVal = count;
    return this;
  }

  single() {
    this.singleMode = true;
    return this;
  }

  maybeSingle() {
    this.maybeSingleMode = true;
    return this;
  }

  private async execute(): Promise<QueryResult<any>> {
    const token = this.getToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    try {
      const res = await fetch(`${BASE_URL}/rest/${encodeURIComponent(this.table)}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: this.action,
          select: this.selectClause,
          payload: this.payload,
          onConflict: this.onConflict,
          ignoreDuplicates: this.ignoreDuplicates,
          filters: this.filters,
          order: this.orderSpec,
          limit: this.limitVal,
          single: this.singleMode,
          maybeSingle: this.maybeSingleMode,
        }),
      });
      const json = (await res.json()) as QueryResult<any>;
      return json;
    } catch {
      return {
        data: null,
        error: {
          code: 'NETWORK',
          message: 'Local database server is offline. Start it with "npm run db-server".',
        },
      };
    }
  }

  then<TResult1 = QueryResult<any>, TResult2 = never>(
    onfulfilled?: ((value: QueryResult<any>) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }
}

export function createLocalDbClient(storage: SupportedStorage): SupabaseClient {
  const listeners = new Set<AuthChangeCallback>();

  const readStoredSession = (): StoredLocalSession | null => {
    try {
      const raw = storage.getItem(LOCAL_SESSION_STORAGE_KEY);
      if (!raw || typeof raw !== 'string') return null;
      return JSON.parse(raw) as StoredLocalSession;
    } catch {
      return null;
    }
  };

  const writeStoredSession = (session: StoredLocalSession | null) => {
    try {
      if (!session) {
        storage.removeItem(LOCAL_SESSION_STORAGE_KEY);
      } else {
        storage.setItem(LOCAL_SESSION_STORAGE_KEY, JSON.stringify(session));
      }
    } catch {
      // Ignore storage quota errors
    }
  };

  const notifyListeners = (event: string, session: Session | null) => {
    for (const cb of listeners) {
      try {
        cb(event, session);
      } catch {
        // Ignore listener errors
      }
    }
  };

  const getToken = () => readStoredSession()?.access_token ?? null;

  const authFetch = async <T = any>(
    path: string,
    method: 'GET' | 'POST',
    body?: Record<string, unknown>
  ): Promise<{ data: T; error: { message: string } | null }> => {
    const token = getToken();
    const headers: Record<string, string> = {};
    if (body) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;

    try {
      const res = await fetch(`${BASE_URL}${path}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });
      return (await res.json()) as { data: T; error: { message: string } | null };
    } catch {
      return {
        data: {} as T,
        error: {
          message: 'Unable to reach local database server. Ensure "npm run db-server" is running.',
        },
      };
    }
  };

  const client = {
    auth: {
      async getSession() {
        const stored = readStoredSession();
        if (!stored) return { data: { session: null }, error: null };

        const res = await authFetch<{ session: StoredLocalSession | null }>('/auth/session', 'GET');
        if (res.error || !res.data?.session) {
          writeStoredSession(null);
          return { data: { session: null }, error: null };
        }
        writeStoredSession(res.data.session);
        return { data: { session: res.data.session as unknown as Session }, error: null };
      },

      async getUser() {
        const stored = readStoredSession();
        if (!stored) return { data: { user: null }, error: null };
        const res = await authFetch<{ user: User | null }>('/auth/user', 'GET');
        if (res.error || !res.data?.user) {
          return { data: { user: null }, error: res.error };
        }
        return { data: { user: res.data.user }, error: null };
      },

      onAuthStateChange(callback: AuthChangeCallback) {
        listeners.add(callback);
        return {
          data: {
            subscription: {
              unsubscribe: () => {
                listeners.delete(callback);
              },
            },
          },
        };
      },

      async signUp(params: { email: string; password: string; options?: { data?: Record<string, unknown> } }) {
        const res = await authFetch<{ user: User | null; session: StoredLocalSession | null }>(
          '/auth/signup',
          'POST',
          params as unknown as Record<string, unknown>
        );
        if (!res.error && res.data?.session) {
          writeStoredSession(res.data.session);
          notifyListeners('SIGNED_IN', res.data.session as unknown as Session);
        }
        return res;
      },

      async signInWithPassword(params: { email: string; password: string }) {
        const res = await authFetch<{ user: User | null; session: StoredLocalSession | null }>(
          '/auth/login',
          'POST',
          params
        );
        if (!res.error && res.data?.session) {
          writeStoredSession(res.data.session);
          notifyListeners('SIGNED_IN', res.data.session as unknown as Session);
        }
        return res;
      },

      async signOut(_options?: { scope?: string }) {
        const token = getToken();
        if (token) {
          await authFetch('/auth/logout', 'POST');
        }
        writeStoredSession(null);
        notifyListeners('SIGNED_OUT', null);
        return { error: null };
      },

      async resend(params: { type: string; email: string; options?: Record<string, unknown> }) {
        const res = await authFetch('/auth/resend', 'POST', params);
        return { data: res.data, error: res.error };
      },

      async resetPasswordForEmail(email: string, options?: Record<string, unknown>) {
        const res = await authFetch('/auth/reset-password', 'POST', { email, options });
        return { data: res.data, error: res.error };
      },

      async updateUser(attributes: { password?: string }) {
        const res = await authFetch<{ user: User | null }>('/auth/update-user', 'POST', attributes);
        return res;
      },
    },

    from(table: string) {
      return new LocalQueryBuilder(table, getToken);
    },

    async rpc(fnName: string, args: Record<string, unknown> = {}) {
      const token = getToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      try {
        const res = await fetch(`${BASE_URL}/rpc/${encodeURIComponent(fnName)}`, {
          method: 'POST',
          headers,
          body: JSON.stringify(args),
        });
        return (await res.json()) as QueryResult<any>;
      } catch {
        return {
          data: null,
          error: { message: 'Local database server unreachable.' },
        };
      }
    },

    storage: {
      from(bucket: string) {
        return {
          async upload(storagePath: string, file: File | Blob) {
            const token = getToken();
            const headers: Record<string, string> = {
              'Content-Type': file.type || 'application/octet-stream',
            };
            if (token) headers.Authorization = `Bearer ${token}`;

            try {
              const res = await fetch(
                `${BASE_URL}/storage/${encodeURIComponent(bucket)}/upload?path=${encodeURIComponent(storagePath)}`,
                { method: 'POST', headers, body: file }
              );
              return (await res.json()) as QueryResult<{ path: string }>;
            } catch {
              return { data: null, error: { message: 'Failed to upload to local storage.' } };
            }
          },

          async createSignedUrl(storagePath: string, expiresIn = 180) {
            const token = getToken();
            const headers: Record<string, string> = { 'Content-Type': 'application/json' };
            if (token) headers.Authorization = `Bearer ${token}`;

            try {
              const res = await fetch(
                `${BASE_URL}/storage/${encodeURIComponent(bucket)}/sign`,
                {
                  method: 'POST',
                  headers,
                  body: JSON.stringify({ path: storagePath, expiresIn }),
                }
              );
              return (await res.json()) as QueryResult<{ signedUrl: string }>;
            } catch {
              return { data: null, error: { message: 'Failed to create local signed URL.' } };
            }
          },

          async remove(paths: string[]) {
            const token = getToken();
            const headers: Record<string, string> = { 'Content-Type': 'application/json' };
            if (token) headers.Authorization = `Bearer ${token}`;

            try {
              const res = await fetch(
                `${BASE_URL}/storage/${encodeURIComponent(bucket)}/remove`,
                {
                  method: 'POST',
                  headers,
                  body: JSON.stringify({ paths }),
                }
              );
              return (await res.json()) as QueryResult<unknown[]>;
            } catch {
              return { data: null, error: { message: 'Failed to delete from local storage.' } };
            }
          },
        };
      },
    },
  };

  return client as unknown as SupabaseClient;
}
