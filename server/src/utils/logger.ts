type LogLevel = 'info' | 'warn' | 'error';

type LogContext = Record<string, unknown>;

const writeLog = (
  level: LogLevel,
  message: string,
  context: LogContext = {},
): void => {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...context,
  };

  const output = JSON.stringify(entry);

  if (level === 'error') {
    console.error(output);
  } else if (level === 'warn') {
    console.warn(output);
  } else {
    console.info(output);
  }
};

export const logger = {
  info: (message: string, context?: LogContext): void =>
    writeLog('info', message, context),
  warn: (message: string, context?: LogContext): void =>
    writeLog('warn', message, context),
  error: (message: string, context?: LogContext): void =>
    writeLog('error', message, context),
};
