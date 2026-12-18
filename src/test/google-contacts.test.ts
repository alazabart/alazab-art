import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ContactsApiError,
  displayNameOf,
  listContacts,
  primaryEmailOf,
  primaryPhoneOf,
  searchContacts,
  whatsappHrefFromPhone,
} from "@/lib/google-contacts/api";
import {
  GOOGLE_CONTACTS_SCOPES,
  GOOGLE_DRIVE_SCOPES,
  GOOGLE_WORKSPACE_SCOPES,
} from "@/lib/google-drive/auth";

describe("Google Workspace combined OAuth scopes", () => {
  it("preserves all 13 Drive scopes and includes all 10 Contacts/People scopes", () => {
    expect(GOOGLE_DRIVE_SCOPES).toHaveLength(13);
    expect(GOOGLE_CONTACTS_SCOPES).toHaveLength(10);
    expect(GOOGLE_WORKSPACE_SCOPES).toEqual(
      expect.arrayContaining([...GOOGLE_DRIVE_SCOPES, ...GOOGLE_CONTACTS_SCOPES]),
    );
    expect(GOOGLE_CONTACTS_SCOPES).toContain("https://www.googleapis.com/auth/contacts");
    expect(GOOGLE_CONTACTS_SCOPES).toContain("https://www.googleapis.com/auth/contacts.readonly");
    expect(GOOGLE_CONTACTS_SCOPES).toContain("https://www.googleapis.com/auth/directory.readonly");
    expect(GOOGLE_CONTACTS_SCOPES).toContain(
      "https://www.googleapis.com/auth/user.phonenumbers.read",
    );
  });
});

describe("Google People API client helpers", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("extracts display names, emails, phones, and WhatsApp links", () => {
    const person = {
      resourceName: "people/c1",
      names: [{ displayName: "Eng. Mohamed Alazab", givenName: "Mohamed", familyName: "Alazab" }],
      emailAddresses: [{ value: "info@alazab.com" }],
      phoneNumbers: [{ value: "+20 100 400 6620" }],
    };

    expect(displayNameOf(person)).toBe("Eng. Mohamed Alazab");
    expect(primaryEmailOf(person)).toBe("info@alazab.com");
    expect(primaryPhoneOf(person)).toBe("+20 100 400 6620");
    expect(whatsappHrefFromPhone("+20 100 400 6620")).toBe("https://wa.me/201004006620");
    expect(whatsappHrefFromPhone("123")).toBeNull();
  });

  it("lists and searches contacts with Bearer auth and surfaces 401 errors", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            connections: [{ resourceName: "people/1", names: [{ displayName: "Client A" }] }],
            totalItems: 1,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            results: [{ person: { resourceName: "people/2", names: [{ displayName: "Alazab" }] } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { message: "Token expired" } }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        }),
      );

    const listRes = await listContacts("tok_people");
    expect(listRes.people).toHaveLength(1);
    expect(listRes.totalItems).toBe(1);
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining("https://people.googleapis.com/v1/people/me/connections?"),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer tok_people" }),
      }),
    );

    const searchRes = await searchContacts("tok_people", "Alazab");
    expect(searchRes.people).toHaveLength(1);

    await expect(listContacts("expired_tok")).rejects.toMatchObject({
      name: "ContactsApiError",
      status: 401,
      isUnauthorized: true,
    } satisfies Partial<ContactsApiError>);
  });
});
