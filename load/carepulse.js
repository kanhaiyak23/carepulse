// k6 load test for CarePulse. Pick a scenario with -e SCENARIO=landing|signin|dashboard.
// Needs a running production build (npm run build && npx next start -p 3200); see load/run.sh.
import http from "k6/http";
import { check } from "k6";

const BASE = __ENV.BASE_URL || "http://localhost:3200";
const SCENARIO = __ENV.SCENARIO || "landing";
const VUS = Number(__ENV.VUS || 20);
const DURATION = __ENV.DURATION || "30s";

export const options = {
  scenarios: {
    [SCENARIO]: { executor: "constant-vus", vus: VUS, duration: DURATION },
  },
  summaryTrendStats: ["avg", "med", "p(90)", "p(95)", "p(99)", "max"],
  thresholds: { checks: ["rate>0.99"] },
};

const signInBody = JSON.stringify([
  { name: "Load Patient", email: __ENV.LOAD_EMAIL, phone: __ENV.LOAD_PHONE },
]);

export default function () {
  if (SCENARIO === "landing") {
    // Server-rendered sign-in page.
    const res = http.get(`${BASE}/`);
    check(res, { "200": (r) => r.status === 200, "form rendered": (r) => r.body.includes("Get Started") });
  } else if (SCENARIO === "signin") {
    // Returning-patient sign-in: the createUser server action, backed by Appwrite.
    const res = http.post(`${BASE}/`, signInBody, {
      headers: {
        "Next-Action": __ENV.SIGNIN_ACTION_ID,
        Accept: "text/x-component",
        "Content-Type": "text/plain;charset=UTF-8",
      },
    });
    check(res, { "200": (r) => r.status === 200, "user returned": (r) => r.body.includes(__ENV.LOAD_USER_ID) });
  } else if (SCENARIO === "dashboard") {
    // Admin dashboard: session check in middleware, then the appointment list from Appwrite.
    const res = http.get(`${BASE}/admin`, {
      headers: { Cookie: `admin_session=${__ENV.ADMIN_TOKEN}` },
      redirects: 0,
    });
    check(res, { "200": (r) => r.status === 200, "table rendered": (r) => r.body.includes("Scheduled appointment") });
  }
}
