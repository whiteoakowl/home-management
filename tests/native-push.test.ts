import { test } from "node:test";
import assert from "node:assert/strict";
import { createVerify, generateKeyPairSync } from "node:crypto";
import { apnsPayload, fcmMessage, signJwt } from "../src/lib/native-push-format";

const parts = (jwt: string) => jwt.split(".").map((p, i) => (i < 2 ? JSON.parse(Buffer.from(p, "base64url").toString()) : p));

test("APNs token is an ES256 JWT Apple can verify", () => {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  const jwt = signJwt({ kid: "ABC123" }, { iss: "TEAM1", iat: 1 }, pem, "ES256");
  const [h, c, sig] = parts(jwt) as [Record<string, string>, Record<string, unknown>, string];
  assert.deepEqual(h, { alg: "ES256", typ: "JWT", kid: "ABC123" });
  assert.deepEqual(c, { iss: "TEAM1", iat: 1 });
  const input = jwt.split(".").slice(0, 2).join(".");
  assert.ok(createVerify("SHA256").update(input).verify({ key: publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(sig, "base64url")));
});

test("Google token is an RS256 JWT, and escaped newlines in the key are accepted", () => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString().replace(/\n/g, "\\n");
  const jwt = signJwt({}, { iss: "x@y.iam.gserviceaccount.com" }, pem, "RS256");
  const input = jwt.split(".").slice(0, 2).join(".");
  assert.ok(createVerify("SHA256").update(input).verify(publicKey, Buffer.from(jwt.split(".")[2]!, "base64url")));
});

test("messages carry title, body and a safe in-app link only", () => {
  const a = apnsPayload({ title: "Chores due", body: "Feed the chickens", href: "/house/chores", tag: "chore" });
  assert.deepEqual(a, { aps: { alert: { title: "Chores due", body: "Feed the chickens" }, sound: "default", "thread-id": "chore" }, href: "/house/chores" });
  assert.equal(apnsPayload({ title: "x", href: "https://evil.example" }).href, "/");
  const f = fcmMessage("tok", { title: "Hi", href: "//evil.example" });
  assert.equal(f.message.token, "tok");
  assert.equal(f.message.data.href, "/", "a //host link would leave the app");
  assert.equal(apnsPayload({ title: "x", href: "/\\evil.example" }).href, "/");
  assert.equal(f.message.android.priority, "high");
});
