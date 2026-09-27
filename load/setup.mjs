// Prepares a load run: creates the load-test patient, issues an admin token and finds the sign-in action id.
// Prints shell exports. `node load/setup.mjs --teardown` deletes the load-test patient.
import fs from "fs";
import crypto from "crypto";
import * as sdk from "node-appwrite";
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());
const LOAD_EMAIL = "load.patient@carepulse.test";
const LOAD_PHONE = "+15555550150"; // 555-01xx numbers are fictional

const client = new sdk.Client()
  .setEndpoint(process.env.NEXT_PUBLIC_ENDPOINT)
  .setProject(process.env.PROJECT_ID)
  .setKey(process.env.API_KEY);
const users = new sdk.Users(client);
const existing = (await users.list([sdk.Query.equal("email", [LOAD_EMAIL])])).users;

if (process.argv.includes("--teardown")) {
  for (const u of existing) await users.delete(u.$id);
  console.error(`deleted ${existing.length} load-test user(s)`);
  process.exit(0);
}

const user = existing[0] ?? (await users.create(sdk.ID.unique(), LOAD_EMAIL, LOAD_PHONE, undefined, "Load Patient"));

// Same token format as lib/admin-session.ts.
const secret = process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSKEY;
const expiresAt = String(Math.floor(Date.now() / 1000) + 2 * 60 * 60);
const adminToken = `${expiresAt}.${crypto.createHmac("sha256", secret).update(expiresAt).digest("hex")}`;

const manifest = JSON.parse(fs.readFileSync(".next/server/server-reference-manifest.json", "utf8"));
const actionId = Object.entries(manifest.node).find(([, v]) => v.exportedName === "createUser")[0];

console.log(`export LOAD_EMAIL=${LOAD_EMAIL} LOAD_PHONE='${LOAD_PHONE}' LOAD_USER_ID=${user.$id}`);
console.log(`export ADMIN_TOKEN=${adminToken} SIGNIN_ACTION_ID=${actionId}`);
