// Signing in with GitHub, for whoever wants their private repositories in the
// story too. No database: the session and the token live in encrypted cookies,
// the token for five minutes, which is how long it takes to read a year.

import { betterAuth } from "better-auth";
import { github } from "./github";

const site = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const auth = betterAuth({
  baseURL: site ? `https://${site}` : "http://localhost:3000",
  // nothing of the sign-in outlives the story it was for
  session: { expiresIn: 10 * 60 },
  socialProviders: {
    github: {
      clientId: process.env.GITHUB_CLIENT_ID ?? "",
      clientSecret: process.env.GITHUB_CLIENT_SECRET ?? "",
      // GitHub has no scope that only reads a private repository
      scope: ["repo"],
    },
  },
});

/** Who is signed in, with their own token. Null when nobody is, or once the
 *  token's five minutes are over. */
export async function signedIn(request: Request) {
  const token = await auth.api
    .getAccessToken({
      body: { useAccountCookie: true },
      headers: request.headers,
    })
    .then(({ accessToken }) => accessToken)
    .catch(() => null);
  if (!token) return null;
  const { data } = await github("{ viewer { login } }", {}, token);
  const login: string | undefined = data?.viewer?.login;
  return login ? { login, token } : null;
}
