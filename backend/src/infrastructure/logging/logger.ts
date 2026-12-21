import { createRequire } from 'node:module';
import pino from 'pino';
import { env } from '../../config/env.js';

const require = createRequire(import.meta.url);

if (env.NODE_ENV === 'development' && !process.env.FORCE_COLOR) {
  process.env.FORCE_COLOR = '1';
}

const devStream =
  env.NODE_ENV === 'development'
    ? require('pino-pretty')({
        colorize: true,
        singleLine: true,
        translateTime: 'HH:MM:ss',
        ignore: 'pid,hostname,service,env,req,res,responseTime,requestId',
        messageFormat: (log: Record<string, unknown>, messageKey: string) => {
          const req = log.req as { method?: string; url?: string } | undefined;
          const res = log.res as { statusCode?: number } | undefined;
          const responseTime = log.responseTime as number | undefined;

          if (req?.method && res?.statusCode !== undefined) {
            const method = `\x1b[1;36m${req.method}\x1b[0m`;
            const url = req.url ?? '';
            const statusColor =
              res.statusCode >= 500
                ? '\x1b[31m'
                : res.statusCode >= 400
                  ? '\x1b[33m'
                  : res.statusCode >= 300
                    ? '\x1b[36m'
                    : '\x1b[32m';
            const status = `${statusColor}${res.statusCode}\x1b[0m`;
            const time =
              responseTime !== undefined ? `\x1b[90m(${Math.round(responseTime)}ms)\x1b[0m` : '';
            return `${method} ${url} ${status} ${time}`.trim();
          }

          return String(log[messageKey] ?? '');
        },
      })
    : undefined;

export const logger = pino(
  {
    level: env.LOG_LEVEL,
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'req.body.password',
        'req.body.token',
        'req.body.refreshToken',
        '*.password',
        '*.secret',
      ],
      censor: '[REDACTED]',
    },
    formatters: {
      level: (label) => ({ level: label }),
    },
    timestamp: pino.stdTimeFunctions.isoTime,
    base: {
      service: 'ott-backend',
      env: env.NODE_ENV,
    },
  },
  devStream
);
