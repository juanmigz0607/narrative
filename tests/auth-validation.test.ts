import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  forgotPasswordSchema,
  getCallbackOrigin,
  loginSchema,
  registerSchema,
  sanitizeRedirectPath,
} from "../lib/validations/auth.ts";
import {
  PERSISTENT_SESSION_MAX_AGE_SECONDS,
  SESSION_ONLY_COOKIE_NAME,
  applySessionPersistenceToCookieOptions,
  isSessionOnlyPreference,
} from "../lib/supabase/session-persistence.ts";

describe("Student authentication & registration validation", () => {
  it("accepts valid student registration without course/section or campus", () => {
    const res = registerSchema.safeParse({
      fullName: "Maria Clara Reyes",
      email: "maria.reyes@student.edu.ph",
      password: "Password123",
      confirmPassword: "Password123",
    });
    assert.equal(res.success, true);
  });

  it("rejects weak or mismatched registration passwords", () => {
    const weak = registerSchema.safeParse({
      fullName: "Maria Clara",
      email: "maria@student.edu.ph",
      password: "onlyletters",
      confirmPassword: "onlyletters",
    });
    assert.equal(weak.success, false);

    const mismatch = registerSchema.safeParse({
      fullName: "Maria Clara",
      email: "maria@student.edu.ph",
      password: "Password123",
      confirmPassword: "Password456",
    });
    assert.equal(mismatch.success, false);
  });

  it("validates login credentials and rememberMe flag", () => {
    const res = loginSchema.safeParse({
      email: "student@university.edu",
      password: "Password123",
      rememberMe: false,
    });
    assert.equal(res.success, true);
    if (res.success) assert.equal(res.data.rememberMe, false);

    const badEmail = loginSchema.safeParse({
      email: "not-an-email",
      password: "Password123",
    });
    assert.equal(badEmail.success, false);
  });

  it("validates forgot-password email format", () => {
    assert.equal(
      forgotPasswordSchema.safeParse({ email: "student@university.edu" })
        .success,
      true
    );
    assert.equal(
      forgotPasswordSchema.safeParse({ email: "invalid" }).success,
      false
    );
  });

  it("sanitizes OAuth redirect destinations to prevent open redirects", () => {
    assert.equal(sanitizeRedirectPath(null), "/dashboard");
    assert.equal(sanitizeRedirectPath(undefined), "/dashboard");
    assert.equal(sanitizeRedirectPath(""), "/dashboard");
    assert.equal(sanitizeRedirectPath("/dashboard"), "/dashboard");
    assert.equal(
      sanitizeRedirectPath("/reports/new?template=1"),
      "/reports/new?template=1"
    );

    // Reject external, protocol-relative, backslash, control-char, and loop paths
    assert.equal(sanitizeRedirectPath("https://evil.example/phish"), "/dashboard");
    assert.equal(sanitizeRedirectPath("//evil.example/phish"), "/dashboard");
    assert.equal(sanitizeRedirectPath("/\\evil.example"), "/dashboard");
    assert.equal(sanitizeRedirectPath("javascript:alert(1)"), "/dashboard");
    assert.equal(sanitizeRedirectPath("/dashboard\r\nX-Injected: 1"), "/dashboard");
    assert.equal(sanitizeRedirectPath("/auth/callback"), "/dashboard");
    assert.equal(sanitizeRedirectPath("/api/auth/callback?next=/dashboard"), "/dashboard");
  });

  it("resolves callback origin safely across local and forwarded Vercel hosts", () => {
    const originalEnv = process.env.NODE_ENV;
    try {
      (process.env as Record<string, string | undefined>).NODE_ENV = "development";
      const localReq = new Request("http://localhost:3000/auth/callback?code=abc", {
        headers: { "x-forwarded-host": "spoofed.example" },
      });
      assert.equal(getCallbackOrigin(localReq), "http://localhost:3000");

      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      const vercelReq = new Request("http://internal/auth/callback?code=abc", {
        headers: {
          "x-forwarded-host": "autonarrate.vercel.app",
          "x-forwarded-proto": "https",
        },
      });
      assert.equal(getCallbackOrigin(vercelReq), "https://autonarrate.vercel.app");

      const badHostReq = new Request("https://autonarrate.vercel.app/auth/callback", {
        headers: { "x-forwarded-host": "evil.com/path" },
      });
      assert.equal(getCallbackOrigin(badHostReq), "https://autonarrate.vercel.app");
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = originalEnv;
    }
  });

  it("applies Remember Me persistence rules to Supabase SSR auth cookies", () => {
    assert.equal(
      isSessionOnlyPreference([
        { name: SESSION_ONLY_COOKIE_NAME, value: "1" },
      ]),
      true
    );
    assert.equal(
      isSessionOnlyPreference([
        { name: SESSION_ONLY_COOKIE_NAME, value: "" },
      ]),
      false
    );

    // Unchecked (session-only): strip maxAge and expires
    const sessionOpts = applySessionPersistenceToCookieOptions(
      {
        path: "/",
        httpOnly: true,
        maxAge: 3600,
        expires: new Date(Date.now() + 3600_000),
      },
      true,
      false
    );
    assert.equal("maxAge" in sessionOpts, false);
    assert.equal("expires" in sessionOpts, false);
    assert.equal(sessionOpts.secure, false);

    // Checked (persistent): enforce 30-day maxAge and secure in production
    const persistentOpts = applySessionPersistenceToCookieOptions(
      { path: "/", httpOnly: true, maxAge: 3600 },
      false,
      true
    );
    assert.equal(persistentOpts.maxAge, PERSISTENT_SESSION_MAX_AGE_SECONDS);
    assert.equal(persistentOpts.secure, true);

    // Cookie deletions (maxAge: 0) are preserved even in session-only mode
    const deleteOpts = applySessionPersistenceToCookieOptions(
      { path: "/", maxAge: 0 },
      true,
      true
    );
    assert.equal(deleteOpts.maxAge, 0);
  });
});
