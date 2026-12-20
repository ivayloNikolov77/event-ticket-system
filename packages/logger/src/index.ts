
import pino from "pino";

export interface LoggerConfig {
  level: string;
  pretty?: boolean;
}

export function createLogger(config: LoggerConfig) {
  return pino({
    level: config.level,
    transport: config.pretty
      ? {
          target: "pino-pretty",
          options: {
            colorize: true,
            translateTime: "SYS:standard",
          },
        }
      : undefined,
  });
}
