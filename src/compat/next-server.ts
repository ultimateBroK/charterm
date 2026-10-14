export class NextResponse extends Response {
  static json(data: any, init?: ResponseInit) {
    return Response.json(data, init);
  }

  static redirect(url: string | URL, status = 307) {
    return Response.redirect(url, status);
  }
}

export type NextRequest = Request & {
  nextUrl: URL;
  cookies?: any;
  ip?: string;
  geo?: any;
};

export function toNextRequest(req: Request): NextRequest {
  const nextUrl = new URL(req.url);
  return new Proxy(req as any, {
    get(target, prop) {
      if (prop === "nextUrl") return nextUrl;
      const value = Reflect.get(target, prop, target);
      if (typeof value === "function") {
        return value.bind(target);
      }
      return value;
    },
  });
}
