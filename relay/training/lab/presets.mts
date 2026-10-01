/**
 * Relay definitions the lab can publish. They use the real connectors in packages/connectors, and step ids
 * are positional (`s0`, `s1`, ...) exactly as apps/web/src/app/builder/page.tsx generates them.
 */
export const presets: Record<string, unknown> = {
  // v1 of "signup welcome": email the user, tell the team, book an onboarding call.
  welcome: {
    trigger: { connector: "chatbox", trigger: "message-posted" },
    steps: [
      { id: "s0", connector: "mailpost", action: "send-email",
        config: { to: "{{trigger.email}}", subject: "Welcome to Acme", body: "Hi {{trigger.name}}!" } },
      { id: "s1", connector: "chatbox", action: "post-message",
        config: { channel: "#signups", text: "New signup: {{trigger.email}} (mail {{steps.0.output.id}})" } },
      { id: "s2", connector: "calendarlite", action: "create-event",
        config: { title: "Onboarding call: {{trigger.email}}", start: "2026-10-01T10:00:00Z" } },
    ],
  },
  // v2, after sales asked to be told first. The builder re-numbers steps, so every id shifts by one.
  "welcome-v2": {
    trigger: { connector: "chatbox", trigger: "message-posted" },
    steps: [
      { id: "s0", connector: "mailpost", action: "send-email",
        config: { to: "sales@acme.test", subject: "New lead", body: "Lead: {{trigger.email}}" } },
      { id: "s1", connector: "mailpost", action: "send-email",
        config: { to: "{{trigger.email}}", subject: "Welcome to Acme", body: "Hi {{trigger.name}}!" } },
      { id: "s2", connector: "chatbox", action: "post-message",
        config: { channel: "#signups", text: "New signup: {{trigger.email}} (mail {{steps.1.output.id}})" } },
      { id: "s3", connector: "calendarlite", action: "create-event",
        config: { title: "Onboarding call: {{trigger.email}}", start: "2026-10-01T10:00:00Z" } },
    ],
  },
  // Used by ladder J2: log every signup to a spreadsheet.
  "welcome-sheet": {
    trigger: { connector: "chatbox", trigger: "message-posted" },
    steps: [
      { id: "s0", connector: "mailpost", action: "send-email",
        config: { to: "{{trigger.email}}", subject: "Welcome to Acme", body: "Hi {{trigger.name}}!" } },
      { id: "s1", connector: "sheetlite", action: "add-row",
        config: { sheetId: "signups", values: { email: "{{trigger.email}}", mail: "{{steps.0.output.id}}" } } },
    ],
  },
};
