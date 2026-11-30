// Proposal descriptions: canonical JSON `{title, body}` addressed by sha256, as
// specified in docs/SCREENS.md and coopquorum-sms-bot/docs/API.md. The app
// never trusts the store: everything it reads is re-hashed and compared with
// the on-chain `description_hash`.

export interface Description {
  title: string;
  body: string;
}

export const TITLE_MAX = 120;
export const BODY_MAX = 20_000;

export class DescriptionError extends Error {
  constructor(
    message: string,
    readonly reason: "invalid" | "not_found" | "mismatch" | "unavailable",
  ) {
    super(message);
  }
}

/** Checks lengths the store enforces, counting Unicode code points. */
export function validateDescription(d: Description): Description {
  const title = d.title.trim();
  const body = d.body.trim();
  const titleLen = [...title].length;
  const bodyLen = [...body].length;
  if (titleLen < 1 || titleLen > TITLE_MAX) {
    throw new DescriptionError(`The title must be 1 to ${TITLE_MAX} characters.`, "invalid");
  }
  if (bodyLen < 1 || bodyLen > BODY_MAX) {
    throw new DescriptionError(`The description must be 1 to ${BODY_MAX.toLocaleString("en")} characters.`, "invalid");
  }
  return { title, body };
}

/** Keys sorted, no whitespace: `{"body":…,"title":…}`. */
export function canonicalJson(d: Description): string {
  return JSON.stringify({ body: d.body, title: d.title });
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function descriptionHash(d: Description): Promise<string> {
  return sha256Hex(canonicalJson(d));
}

const HEX64 = /^[0-9a-f]{64}$/;

function url(apiUrl: string, hash: string): string {
  if (!HEX64.test(hash)) throw new DescriptionError("Not a description hash.", "invalid");
  return `${apiUrl.replace(/\/+$/, "")}/descriptions/${hash}`;
}

/**
 * Stores a description and returns its hash, which becomes the proposal's
 * `description_hash`.
 */
export async function putDescription(
  apiUrl: string,
  d: Description,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  const clean = validateDescription(d);
  const hash = await descriptionHash(clean);
  const target = url(apiUrl, hash);
  let res: Response;
  try {
    res = await fetchImpl(target, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: canonicalJson(clean),
    });
  } catch {
    throw new DescriptionError("Can't reach the description store.", "unavailable");
  }
  if (res.status !== 200 && res.status !== 201) {
    throw new DescriptionError(`The description store refused the text (HTTP ${res.status}).`, "unavailable");
  }
  return hash;
}

/**
 * Fetches a description and checks it against `hash`. Throws `mismatch` when
 * the text does not hash to the on-chain value, so the caller never renders
 * it.
 */
export async function getDescription(
  apiUrl: string,
  hash: string,
  fetchImpl: typeof fetch = fetch,
): Promise<Description> {
  const target = url(apiUrl, hash);
  let res: Response;
  try {
    res = await fetchImpl(target, { headers: { accept: "application/json" } });
  } catch {
    throw new DescriptionError("Can't reach the description store.", "unavailable");
  }
  if (res.status === 404) throw new DescriptionError("No description stored for this proposal.", "not_found");
  if (!res.ok) throw new DescriptionError(`The description store failed (HTTP ${res.status}).`, "unavailable");
  let doc: unknown;
  try {
    doc = await res.json();
  } catch {
    throw new DescriptionError("This description does not match what was proposed.", "mismatch");
  }
  if (
    typeof doc !== "object" ||
    doc === null ||
    typeof (doc as Description).title !== "string" ||
    typeof (doc as Description).body !== "string"
  ) {
    throw new DescriptionError("This description does not match what was proposed.", "mismatch");
  }
  const d = { title: (doc as Description).title, body: (doc as Description).body };
  if ((await descriptionHash(d)) !== hash) {
    throw new DescriptionError("This description does not match what was proposed.", "mismatch");
  }
  return d;
}
