// Side-effect module: import it FIRST. Points every Relay module at the lab infra
// (training/lab/docker-compose.yml) unless you already exported these variables.
const defaults: Record<string, string> = {
  DATABASE_URL: "postgresql://relay:relay@localhost:55442/relay?schema=public",
  REDIS_URL: "redis://localhost:56392",
  VENDOR_FARM_URL: "http://localhost:4400",
  VENDOR_FARM_PORT: "4400",
};
for (const [k, v] of Object.entries(defaults)) process.env[k] ??= v;
export {};
