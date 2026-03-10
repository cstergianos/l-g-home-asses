import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class GlobalMiddleware implements NestMiddleware {
  use(_req: Request, _res: Response, next: NextFunction): void {
    // Auth placeholder: all requests allowed for this exercise
    next();
  }
}
