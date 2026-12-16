type LogArgs = unknown[];

const isDevelopment = typeof __DEV__ !== 'undefined' && __DEV__;

const write = (method: 'log' | 'warn' | 'error', args: LogArgs): void => {
  if (!isDevelopment) {
    return;
  }

  // Never pass credentials, tokens, or password values to this helper.
  console[method](...args);
};

export const logger = {
  debug: (...args: LogArgs): void => write('log', args),
  info: (...args: LogArgs): void => write('log', args),
  warn: (...args: LogArgs): void => write('warn', args),
  error: (...args: LogArgs): void => write('error', args),
};
