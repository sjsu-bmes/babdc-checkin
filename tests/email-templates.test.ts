import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");

describe("emailed auth links", () => {
  it("the reset email goes through the app's own confirm route as a recovery link", () => {
    const html = read("supabase/templates/recovery.html");
    expect(html).toContain("{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery");
  });

  it("the local config uses it", () => {
    expect(read("supabase/config.jsonc")).toContain("./supabase/templates/recovery.html");
  });

  it("the sign-up email still confirms as an email link", () => {
    expect(read("supabase/templates/confirmation.html")).toContain("type=email");
  });
});
