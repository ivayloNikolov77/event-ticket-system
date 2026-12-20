
import { randomUUID } from "node:crypto";
import { EventCreatedEventSchema } from "@event-ticket-system/contracts";
import {
  connectProducer,
  publishMessage,
  disconnectProducer,
} from "./producer.js";

async function main() {
  await connectProducer();

  try {
    for (let i = 1; i <= 12; i++) {
      const event = EventCreatedEventSchema.parse({
        eventType: "event.created",
        version: 1,
        occurredAt: new Date().toISOString(),
        data: {
          eventId: randomUUID(),
          title: `Music Festival ${i}`,
          category: "Music",
          location: "Sofia, Bulgaria",
          startDate: "2027-06-15T18:00:00.000Z",
          price: 85 + i,
        },
      });

      await publishMessage(
        "event.created",
        event.data.eventId,
        event,
      );
    }

    console.log("Published 12 events successfully!");
  } finally {
    await disconnectProducer();
  }
}

main().catch((error) => {
  console.error("Failed to publish events:", error);
  process.exitCode = 1;
});
