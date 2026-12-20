import { openApiSpec } from "@/lib/integration/openapi";

/** GET /api/v1/openapi.json — OpenAPI 3.1 description of the partner API. */
export function GET(request: Request) {
  return Response.json(openApiSpec(new URL(request.url).origin), { headers: { "Cache-Control": "public, max-age=300" } });
}
