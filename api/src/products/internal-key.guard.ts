import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import type { Request } from "express";

// Only the agent knows INTERNAL_KEY; user tokens never pass this guard
@Injectable()
export class InternalKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<Request>();
    const key = req.headers["x-internal-key"];
    if (!key || key !== process.env.INTERNAL_KEY) {
      throw new UnauthorizedException("Invalid internal key");
    }
    return true;
  }
}
