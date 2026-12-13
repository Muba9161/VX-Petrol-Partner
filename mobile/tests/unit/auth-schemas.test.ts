import { fieldErrorsFrom, registerSchema, signInSchema } from "@/features/auth/schemas";
import { roleLabels } from "@/features/auth/roles";

describe("signInSchema", () => {
  it("normalises an email to lower case and a mobile number to 10 digits", () => {
    expect(signInSchema.parse({ identity: " Arjun@PetrolPartner.in ", password: "x" }).identity).toBe(
      "arjun@petrolpartner.in",
    );
    expect(signInSchema.parse({ identity: "+91 98110 11223", password: "x" }).identity).toBe(
      "9811011223",
    );
  });

  it("rejects an identity that is neither an email nor an Indian mobile number", () => {
    for (const identity of ["", "ab", "5811011223", "98110", "not an email"]) {
      expect(signInSchema.safeParse({ identity, password: "x" }).success).toBe(false);
    }
  });

  it("requires a password", () => {
    const result = signInSchema.safeParse({ identity: "9811011223", password: "" });
    expect(result.success).toBe(false);
    if (!result.success) expect(fieldErrorsFrom(result.error).password).toBe("Enter your password.");
  });
});

describe("registerSchema", () => {
  const valid = {
    name: "Arjun R.",
    email: "Arjun@PetrolPartner.in",
    mobile: "+91 98110 11223",
    password: "Password@123",
    organizationName: "",
    termsAccepted: true,
  };

  it("accepts a complete form and cleans it up", () => {
    expect(registerSchema.parse(valid)).toEqual({
      ...valid,
      email: "arjun@petrolpartner.in",
      mobile: "9811011223",
      organizationName: undefined,
    });
  });

  it("reports every problem with the same messages as the server", () => {
    const result = registerSchema.safeParse({
      name: "A",
      email: "nope",
      mobile: "123",
      password: "short",
      organizationName: "X",
      termsAccepted: false,
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(fieldErrorsFrom(result.error)).toEqual({
      name: "Enter your full name.",
      email: "Enter a valid email address.",
      mobile: "Enter a valid 10-digit Indian mobile number starting with 6–9.",
      password: "Use at least 8 characters.",
      organizationName: "Use at least 2 characters.",
      termsAccepted: "Accept the terms to continue.",
    });
  });
});

describe("roleLabels", () => {
  const owner = { id: "m", organizationId: "o", userId: "u", outletId: null };

  it("lists active roles in the standard order and ignores inactive ones", () => {
    const labels = roleLabels({
      user: { systemRole: "USER" },
      memberships: [
        { ...owner, role: "Fuel attendant", status: "active" },
        { ...owner, role: "Owner", status: "active" },
        { ...owner, role: "HR", status: "deactivated" },
        { ...owner, role: "Supervisor", status: "invited" },
      ],
    });
    expect(labels).toEqual(["Owner", "Fuel attendant"]);
  });

  it("puts the platform role first", () => {
    expect(roleLabels({ user: { systemRole: "VORLDX_ADMIN" }, memberships: [] })).toEqual([
      "VorldX admin",
    ]);
  });
});
