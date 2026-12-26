// Import first: reads .env.local or .env the way Next does, before the database client is created.
for (const file of [".env.local", ".env"]) {
  try { process.loadEnvFile(file); } catch { /* file is optional */ }
}
