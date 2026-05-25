import { DatabaseService } from "../database/database.service";
import { ensureInitialAdminUser } from "../modules/auth/auth.service";

async function main() {
  const databaseService = new DatabaseService();

  try {
    await databaseService.connect();
    const user = await ensureInitialAdminUser(databaseService.db);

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
