import { connectDatabase, disconnectDatabase } from "../../config/database.js";
import { findUsersMatchingEvent } from "./preference.repository.js";

async function main() {
  try {
    await connectDatabase();

    const sofiaMusicUsers = await findUsersMatchingEvent("MUSIC", "Sofia");
    const varnaMusicUsers = await findUsersMatchingEvent("MUSIC", "Varna");

    console.log("MUSIC in Sofia:", sofiaMusicUsers);
    console.log("MUSIC in Varna:", varnaMusicUsers);
  } finally {
    await disconnectDatabase();
  }
}

void main();