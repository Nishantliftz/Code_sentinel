export const date = (v: string) => (v ? new Date(v).toLocaleString() : "—");
export const architectures = [
  "MVC",
  "Three-layer",
  "Clean architecture",
  "Microservices",
  "Custom",
];
export const severities = ["Critical", "High", "Medium", "Low"];
export const running = (s: string) =>
  /pending|running|queued|processing|in.progress|starting/i.test(s);
