import { DatabaseService } from "../database/database.service";
import { ensureInitialAdminUser } from "../modules/auth/auth.service";

function requireSeedEnv(name: string) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} es requerido para ejecutar seed:initial-admin.`);
  }

  return value;
}

async function main() {
  const seedInput = {
    email: requireSeedEnv("INITIAL_ADMIN_EMAIL"),
    password: requireSeedEnv("INITIAL_ADMIN_PASSWORD"),
    name: requireSeedEnv("INITIAL_ADMIN_NAME"),
  };
  const databaseService = new DatabaseService();

  try {
    await databaseService.connect();
    const user = await ensureInitialAdminUser(databaseService.db, seedInput);

    if (!user) {
      throw new Error("No se pudo crear o actualizar el admin inicial.");
    }

    console.log(`Admin inicial listo: ${user.email}`);
  } finally {
    await databaseService.close();
  }
}

main().catch((error) => {
  console.error("Fallo al preparar el admin inicial.", error);
  process.exit(1);
});
