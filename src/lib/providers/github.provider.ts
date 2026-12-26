/**
 * GitHub Provider — API mode (active).
 *
 * Authentication is handled via GitHub OAuth:
 *   1. authenticate() redirects the browser to GitHub's authorize endpoint.
 *   2. GitHub redirects back to /auth/github/callback with ?code=...&state=...
 *   3. GitHubCallback.tsx picks up the code and calls connect(), which invokes
 *      the connectGitHub AppSync mutation (Lambda handler on the backend).
 *
 * Data fetching and VQ item creation happen server-side in the Lambda.
 * The client-side parse() is a no-op — it exists only to satisfy the Provider interface.
 */
import { generateClient } from 'aws-amplify/data';
import { ProviderRegistry } from './ProviderRegistry';
import type { Provider, RawProviderData, ParsedProviderData } from './ProviderInterface';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const client = generateClient<any>();

class GitHubProvider implements Provider {
  readonly id = 'github';
  readonly displayName = 'GitHub';
  readonly mode = 'api' as const;
  readonly defaultState = 'active' as const;

  /**
   * Initiates the GitHub OAuth flow by redirecting to GitHub's authorization URL.
   * A CSRF state token is stored in sessionStorage and checked in GitHubCallback.tsx.
   * Returns '' because navigation happens before this function returns.
   */
  async authenticate(): Promise<string> {
    const clientId = import.meta.env.VITE_GITHUB_CLIENT_ID ?? '';
    const redirectUri = `${window.location.origin}/auth/github/callback`;
    const state = crypto.randomUUID();
    sessionStorage.setItem('github_oauth_state', state);

    const params = new URLSearchParams({
      client_id: clientId,
      scope: 'read:user,public_repo',
      state,
      redirect_uri: redirectUri,
    });
    window.location.href = `https://github.com/login/oauth/authorize?${params.toString()}`;
    return ''; // navigation happens before this returns
  }

  /**
   * Data fetching is handled server-side — this is a no-op on the client.
   */
  async fetchData(_token: string): Promise<RawProviderData> {
    return { items: [] };
  }

  /**
   * Parsing is handled server-side — no-op on the client.
   */
  parse(_raw: RawProviderData): ParsedProviderData {
    return { vqItems: [] };
  }

  /**
   * Exchanges the OAuth code for a token (server-side) and imports GitHub data.
   * Called by GitHubCallback.tsx after a successful redirect.
   */
  async connect(code: string, state: string): Promise<boolean> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = await (client as any).mutations.connectGitHub({ code, csrfState: state });
    if (result.errors?.length) throw new Error(result.errors[0].message);
    return result.data ?? false;
  }

  /**
   * Removes the stored GitHub token for the current user.
   */
  async disconnect(): Promise<boolean> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = await (client as any).mutations.disconnectGitHub({});
    if (result.errors?.length) throw new Error(result.errors[0].message);
    return result.data ?? false;
  }
}

export const githubProvider = new GitHubProvider();

// Auto-register on import
ProviderRegistry.getInstance().register(githubProvider);
