import type { ExecutionContext} from "@nestjs/common";
import { createParamDecorator, UnauthorizedException } from "@nestjs/common";
import type { RequestWithActor } from "./actor.js";

export const Actor = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => {
    const request = context.switchToHttp().getRequest<RequestWithActor>();
    if (!request.user) throw new UnauthorizedException();
    return request.user;
  },
);
