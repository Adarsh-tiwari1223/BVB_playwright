const timestamp = () => new Date().toISOString();

export const logger = {
  info:  (msg: string) => console.log(`[INFO]  ${timestamp()} ${msg}`),
  warn:  (msg: string) => console.warn(`[WARN]  ${timestamp()} ${msg}`),
  error: (msg: string) => console.error(`[ERROR] ${timestamp()} ${msg}`),
};
