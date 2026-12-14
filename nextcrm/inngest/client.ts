import { Inngest } from "inngest";

export const inngest = new Inngest({
  // Keep the CRM buildable on platforms where background jobs have not been
  // connected yet. Set INNGEST_ID/INNGEST_APP_NAME and the signing/event keys
  // to enable the hosted Inngest integration in production.
  id: process.env.INNGEST_ID || "de-jong-interieur",
  name: process.env.INNGEST_APP_NAME || "De Jong Interieur",
  eventKey: process.env.INNGEST_EVENT_KEY,
  signingKey: process.env.INNGEST_SIGNING_KEY,
});
