import type { NextFunction, Request, Response } from "express";

export function handleApiNotFound(_request: Request, response: Response) {
  response.status(404).json({
    error: { code: "NOT_FOUND", message: "API route not found" },
  });
}

export function handleApiError(
  error: unknown,
  request: Request,
  response: Response,
  next: NextFunction,
) {
  console.error("API request failed", {
    method: request.method,
    path: request.path,
    error,
  });

  if (response.headersSent) {
    next(error);
    return;
  }

  response.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "Unable to complete the request",
    },
  });
}
