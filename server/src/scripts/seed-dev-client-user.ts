import { DatabaseService } from "../database/database.service";
import { ensureDevelopmentClientUser } from "../modules/auth/auth.service";

async function main() {
  const databaseService = new DatabaseService();

  try {
    await databaseService.connect();
    const user = await ensureDevelopmentClientUser(databaseService.db);

    if (!user) {
      throw new Error("No se pudo crear o actualizar el usuario cliente de desarrollo.");
    }

    console.log(`Usuario cliente listo: ${user.email}`);
  } finally {
    await databaseService.close();
  }
}

main().catch((error) => {
  console.error("Fallo al preparar el usuario cliente de desarrollo.", error);
  process.exit(1);
});
