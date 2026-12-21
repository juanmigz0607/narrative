import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
} from "../lib/validations/auth.ts";

describe("Student authentication & registration validation", () => {
  it("accepts valid student registration with course/section and optional campus", () => {
    const res = registerSchema.safeParse({
      fullName: "Maria Clara Reyes",
      email: "maria.reyes@student.edu.ph",
      courseSection: "BSIT 4-A",
      campus: "Main Campus",
      password: "Password123",
      confirmPassword: "Password123",
    });
    assert.equal(res.success, true);
  });

  it("rejects weak or mismatched registration passwords", () => {
    const weak = registerSchema.safeParse({
      fullName: "Maria Clara",
      email: "maria@student.edu.ph",
      courseSection: "BSIT 4-A",
      password: "onlyletters",
      confirmPassword: "onlyletters",
    });
    assert.equal(weak.success, false);

    const mismatch = registerSchema.safeParse({
      fullName: "Maria Clara",
      email: "maria@student.edu.ph",
      courseSection: "BSIT 4-A",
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
});
