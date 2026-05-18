import { startServer } from "./server";

startServer().catch((error) => {
  console.error("No se pudo iniciar el servidor.", error);
  process.exit(1);
});
