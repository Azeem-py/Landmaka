import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Request, Response } from 'express';

interface FieldDetail {
  field: string;
  message: string;
}

/**
 * Global error envelope so the web dashboard can render communicating,
 * user-friendly messages: { success:false, code, message, details?, path, timestamp }.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'An unexpected error occurred. Please try again.';
    let code = 'INTERNAL_ERROR';
    let details: FieldDetail[] | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse() as
        | string
        | { message?: string | string[]; error?: string; code?: string; details?: FieldDetail[] };

      if (typeof body === 'string') {
        message = body;
      } else if (body) {
        if (typeof body.code === 'string') code = body.code;
        if (Array.isArray(body.details)) details = body.details;
        if (Array.isArray(body.message)) {
          message = body.message.join(', ');
          details =
            details ??
            body.message.map((m) => ({
              field: 'general',
              message: m,
            }));
        } else if (typeof body.message === 'string') {
          message = body.message;
        } else if (typeof body.error === 'string') {
          message = body.error;
        }
      }
      if (code === 'INTERNAL_ERROR') {
        code = this.defaultCodeForStatus(status, details !== undefined);
      }
    }

    // Prisma known errors that bubble up without HttpException mapping.
    const prismaCode = (exception as { code?: string })?.code;
    if (prismaCode === 'P2002') {
      status = HttpStatus.CONFLICT;
      code = 'DUPLICATE_RESOURCE';
      message = 'This record already exists. Please use a unique reference and try again.';
    } else if (prismaCode === 'P2025') {
      status = HttpStatus.NOT_FOUND;
      code = 'NOT_FOUND';
      message = 'The requested record was not found.';
    } else if (prismaCode === 'P2003') {
      status = HttpStatus.BAD_REQUEST;
      code = 'INVALID_REFERENCE';
      message = 'A referenced record does not exist. Please check IDs and try again.';
    }

    response.status(status).json({
      success: false,
      code,
      message,
      ...(details ? { details } : {}),
      path: request.url,
      timestamp: new Date().toISOString(),
    });
  }

  private defaultCodeForStatus(status: number, hasDetails: boolean): string {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return hasDetails ? 'VALIDATION_ERROR' : 'BAD_REQUEST';
      case HttpStatus.UNAUTHORIZED:
        return 'UNAUTHORIZED';
      case HttpStatus.FORBIDDEN:
        return 'FORBIDDEN';
      case HttpStatus.NOT_FOUND:
        return 'NOT_FOUND';
      case HttpStatus.CONFLICT:
        return 'DUPLICATE_RESOURCE';
      case HttpStatus.TOO_MANY_REQUESTS:
        return 'RATE_LIMITED';
      default:
        return status >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR';
    }
  }
}
