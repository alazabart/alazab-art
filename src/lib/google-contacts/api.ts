const PEOPLE_API = "https://people.googleapis.com/v1";

export const CONTACT_PERSON_FIELDS =
  "names,emailAddresses,phoneNumbers,organizations,photos,addresses,biographies,birthdays,metadata";

export interface GooglePerson {
  resourceName: string;
  etag?: string;
  names?: Array<{
    displayName?: string;
    givenName?: string;
    familyName?: string;
  }>;
  emailAddresses?: Array<{
    value?: string;
    type?: string;
  }>;
  phoneNumbers?: Array<{
    value?: string;
    canonicalForm?: string;
    type?: string;
  }>;
  organizations?: Array<{
    name?: string;
    title?: string;
    department?: string;
  }>;
  addresses?: Array<{
    formattedValue?: string;
    city?: string;
    country?: string;
    type?: string;
  }>;
  biographies?: Array<{
    value?: string;
  }>;
  photos?: Array<{
    url?: string;
    default?: boolean;
  }>;
}

export interface ContactInput {
  givenName: string;
  familyName?: string | undefined;
  email?: string | undefined;
  phone?: string | undefined;
  organization?: string | undefined;
  jobTitle?: string | undefined;
  address?: string | undefined;
  notes?: string | undefined;
}

export interface ContactsListResult {
  people: GooglePerson[];
  nextPageToken?: string;
  totalItems?: number;
}

export class ContactsApiError extends Error {
  readonly status: number;
  readonly isUnauthorized: boolean;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ContactsApiError";
    this.status = status;
    this.isUnauthorized = status === 401;
  }
}

async function parsePeopleError(res: Response): Promise<ContactsApiError> {
  let msg = `Google Contacts request failed (${res.status})`;
  try {
    const body = (await res.json()) as { error?: { message?: string } };
    if (body?.error?.message) msg = body.error.message;
  } catch {
    // ignore non-JSON body
  }
  return new ContactsApiError(msg, res.status);
}

async function peopleJson<T>(url: string, accessToken: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    throw await parsePeopleError(res);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

export function displayNameOf(person: GooglePerson): string {
  const n = person.names?.[0];
  if (n?.displayName) return n.displayName;
  const full = [n?.givenName, n?.familyName].filter(Boolean).join(" ").trim();
  if (full) return full;
  return person.emailAddresses?.[0]?.value || person.phoneNumbers?.[0]?.value || "—";
}

export function primaryEmailOf(person: GooglePerson): string {
  return person.emailAddresses?.[0]?.value ?? "";
}

export function primaryPhoneOf(person: GooglePerson): string {
  return person.phoneNumbers?.[0]?.value ?? "";
}

export function primaryOrgOf(person: GooglePerson): { name: string; title: string } {
  const org = person.organizations?.[0];
  return {
    name: org?.name ?? "",
    title: org?.title ?? "",
  };
}

export function whatsappHrefFromPhone(phone: string): string | null {
  const digits = phone.replace(/[^\d+]/g, "").replace(/^\+/, "");
  if (digits.length < 7) return null;
  return `https://wa.me/${digits}`;
}

function toPersonBody(input: ContactInput) {
  return {
    names: [
      {
        givenName: input.givenName.trim(),
        ...(input.familyName?.trim() ? { familyName: input.familyName.trim() } : {}),
      },
    ],
    ...(input.email?.trim()
      ? { emailAddresses: [{ value: input.email.trim(), type: "work" }] }
      : { emailAddresses: [] }),
    ...(input.phone?.trim()
      ? { phoneNumbers: [{ value: input.phone.trim(), type: "mobile" }] }
      : { phoneNumbers: [] }),
    ...(input.organization?.trim() || input.jobTitle?.trim()
      ? {
          organizations: [
            {
              ...(input.organization?.trim() ? { name: input.organization.trim() } : {}),
              ...(input.jobTitle?.trim() ? { title: input.jobTitle.trim() } : {}),
            },
          ],
        }
      : { organizations: [] }),
    ...(input.address?.trim()
      ? { addresses: [{ formattedValue: input.address.trim(), type: "work" }] }
      : { addresses: [] }),
    ...(input.notes?.trim()
      ? { biographies: [{ value: input.notes.trim(), contentType: "TEXT_PLAIN" }] }
      : { biographies: [] }),
  };
}

export async function getMeProfile(accessToken: string): Promise<GooglePerson> {
  const params = new URLSearchParams({
    personFields: "names,emailAddresses,phoneNumbers,organizations,photos,addresses,birthdays",
  });
  return peopleJson<GooglePerson>(`${PEOPLE_API}/people/me?${params.toString()}`, accessToken);
}

export async function listContacts(
  accessToken: string,
  options: { pageToken?: string; pageSize?: number } = {},
): Promise<ContactsListResult> {
  const params = new URLSearchParams({
    personFields: CONTACT_PERSON_FIELDS,
    pageSize: String(options.pageSize ?? 50),
    sortOrder: "FIRST_NAME_ASCENDING",
  });
  if (options.pageToken) {
    params.set("pageToken", options.pageToken);
  }
  const res = await peopleJson<{
    connections?: GooglePerson[];
    nextPageToken?: string;
    totalItems?: number;
  }>(`${PEOPLE_API}/people/me/connections?${params.toString()}`, accessToken);

  return {
    people: res.connections ?? [],
    ...(res.nextPageToken ? { nextPageToken: res.nextPageToken } : {}),
    ...(typeof res.totalItems === "number" ? { totalItems: res.totalItems } : {}),
  };
}

export async function searchContacts(
  accessToken: string,
  query: string,
): Promise<ContactsListResult> {
  const params = new URLSearchParams({
    query: query.trim(),
    readMask: CONTACT_PERSON_FIELDS,
    pageSize: "30",
  });
  const res = await peopleJson<{
    results?: Array<{ person: GooglePerson }>;
  }>(`${PEOPLE_API}/people:searchContacts?${params.toString()}`, accessToken);

  return {
    people: (res.results ?? []).map((r) => r.person),
  };
}

export async function listOtherContacts(
  accessToken: string,
  pageToken?: string,
): Promise<ContactsListResult> {
  const params = new URLSearchParams({
    readMask: "names,emailAddresses,phoneNumbers,photos",
    pageSize: "50",
  });
  if (pageToken) {
    params.set("pageToken", pageToken);
  }
  const res = await peopleJson<{
    otherContacts?: GooglePerson[];
    nextPageToken?: string;
  }>(`${PEOPLE_API}/otherContacts?${params.toString()}`, accessToken);

  return {
    people: res.otherContacts ?? [],
    ...(res.nextPageToken ? { nextPageToken: res.nextPageToken } : {}),
  };
}

export async function listDirectoryPeople(
  accessToken: string,
  query?: string,
): Promise<ContactsListResult> {
  const trimmed = query?.trim() ?? "";
  if (trimmed) {
    const params = new URLSearchParams({
      query: trimmed,
      readMask: "names,emailAddresses,phoneNumbers,organizations,photos",
      sources: "DIRECTORY_SOURCE_TYPE_DOMAIN_PROFILE",
      pageSize: "50",
    });
    const res = await peopleJson<{
      people?: GooglePerson[];
      nextPageToken?: string;
    }>(`${PEOPLE_API}/people:searchDirectoryPeople?${params.toString()}`, accessToken);
    return {
      people: res.people ?? [],
      ...(res.nextPageToken ? { nextPageToken: res.nextPageToken } : {}),
    };
  }

  const params = new URLSearchParams({
    readMask: "names,emailAddresses,phoneNumbers,organizations,photos",
    sources: "DIRECTORY_SOURCE_TYPE_DOMAIN_PROFILE",
    pageSize: "50",
  });
  const res = await peopleJson<{
    people?: GooglePerson[];
    nextPageToken?: string;
  }>(`${PEOPLE_API}/people:listDirectoryPeople?${params.toString()}`, accessToken);
  return {
    people: res.people ?? [],
    ...(res.nextPageToken ? { nextPageToken: res.nextPageToken } : {}),
  };
}

export async function createContact(
  accessToken: string,
  input: ContactInput,
): Promise<GooglePerson> {
  const params = new URLSearchParams({
    personFields: CONTACT_PERSON_FIELDS,
  });
  return peopleJson<GooglePerson>(
    `${PEOPLE_API}/people:createContact?${params.toString()}`,
    accessToken,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(toPersonBody(input)),
    },
  );
}

export async function updateContact(
  accessToken: string,
  resourceName: string,
  etag: string | undefined,
  input: ContactInput,
): Promise<GooglePerson> {
  const params = new URLSearchParams({
    updatePersonFields: "names,emailAddresses,phoneNumbers,organizations,addresses,biographies",
    personFields: CONTACT_PERSON_FIELDS,
  });
  return peopleJson<GooglePerson>(
    `${PEOPLE_API}/${resourceName}:updateContact?${params.toString()}`,
    accessToken,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(etag ? { etag } : {}),
        ...toPersonBody(input),
      }),
    },
  );
}

export async function deleteContact(accessToken: string, resourceName: string): Promise<void> {
  await peopleJson<void>(`${PEOPLE_API}/${resourceName}:deleteContact`, accessToken, {
    method: "DELETE",
  });
}
