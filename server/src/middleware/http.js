import { z } from 'zod';

export class HttpError extends Error {
  constructor(status, message, code, fields) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export function validate(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new HttpError(422, 'Please check the highlighted fields.', 'VALIDATION',
      Object.fromEntries(result.error.issues.map(issue => [issue.path.join('.'), issue.message])));
  }
  return result.data;
}

export function positiveId(value) {
  const id = Number(value);
  if (typeof value !== 'string' || !/^\d+$/.test(value) || !Number.isSafeInteger(id) || id < 1 || id > 2147483647) {
    throw new HttpError(404, 'Record not found.');
  }
  return id;
}

export const idsSchema = z.strictObject({ ids: z.array(z.number().int().positive().max(2147483647)).min(1).max(250) });

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error instanceof HttpError) {
    return res.status(error.status).json({ message: error.message, code: error.code, fields: error.fields });
  }
  if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'A record with that email, name or code already exists.' });
  if (error.code === 'ER_NO_REFERENCED_ROW_2') return res.status(422).json({ message: 'The selected department no longer exists.' });
  if (error.code === 'ER_ROW_IS_REFERENCED_2') return res.status(409).json({ message: 'Departments with assigned faculty cannot be removed.' });
  if (error.name === 'MulterError') {
    return res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({
      message: error.code === 'LIMIT_FILE_SIZE' ? 'This file exceeds the upload size limit.' : 'Upload one file using the expected field.',
    });
  }
  if (error.type === 'entity.too.large') return res.status(413).json({ message: 'Request exceeds the size limit.' });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON request.' });
  if (error.status === 404) return res.status(404).json({ message: 'File not found.' });
  console.error('Request error', req.method, req.path, error.code || error.name);
  return res.status(500).json({ message: 'The request could not be completed. Try again.' });
}
