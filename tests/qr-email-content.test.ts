import { describe, expect, it } from "vitest";
import { qrEmailContent } from "../lib/qr-email";

describe("the QR email", () => {
  it("greets the person and says when and where", () => {
    const { subject, text, html } = qrEmailContent("Ada Lovelace", false);
    expect(subject).toBe("Your BABDC 2027 check-in QR code");
    for (const body of [text, html]) {
      expect(body).toContain("Ada Lovelace");
      expect(body).toContain("March 30, 2027");
      expect(body).toContain("SJSU Student Union Ballroom");
    }
    expect(html).toContain("cid:qr");
  });

  it("shows the code as an attachment image and never writes an ID in the words", () => {
    const { text, html } = qrEmailContent("Ada", false);
    expect(`${text}${html}`).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/);
  });

  it("marks a test email clearly", () => {
    const { subject, text, html } = qrEmailContent("Test Person", true);
    expect(subject.startsWith("[Test]")).toBe(true);
    expect(text).toContain("This is a test");
    expect(html).toContain("This is a test");
  });

  it("does not let a name inject HTML", () => {
    const { html } = qrEmailContent('<script>alert("x")</script>', false);
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });
});
