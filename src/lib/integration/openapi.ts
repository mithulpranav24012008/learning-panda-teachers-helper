import { z } from "zod";
import { SessionPlanSchema } from "../../agent/plan-schema";
import { KitSchema } from "../../agent/schema";
import { PlanRequestBody, QueryRequest } from "../api/schemas";
import { API_VERSION, TeacherRef } from "./partner";

const js = (schema: z.ZodType, io: "input" | "output" = "output") => {
  const out = z.toJSONSchema(schema, { io, unrepresentable: "any" }) as Record<string, unknown>;
  delete out.$schema;
  return out;
};

const error = {
  type: "object",
  required: ["api_version", "error", "message"],
  properties: { api_version: { const: API_VERSION }, error: { type: "string" }, message: { type: "string" } },
};

const errorResponses = {
  "400": { description: "Invalid request body", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
  "401": { description: "Missing or wrong API key", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
  "429": { description: "Rate limit reached (see Retry-After)", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
  "503": { description: "Not configured, quota reached or busy", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
};

/** OpenAPI 3.1 description of the partner API, generated from the same zod schemas the routes validate with. */
export function openApiSpec(serverUrl: string) {
  return {
    openapi: "3.1.0",
    info: {
      title: "Panda Teacher Companion — partner API",
      version: API_VERSION,
      description:
        "Teaching kits and class session plans for CBSE Class 10 and 12, grounded in the NCERT textbooks, in English, Hindi and Tamil (Tamil is written from the English edition). Server-to-server: authenticate with `Authorization: Bearer <API key>`. See docs/integration.md for the sign-in bridge and iframe embedding.",
    },
    servers: [{ url: serverUrl }],
    security: [{ apiKey: [] }],
    components: {
      securitySchemes: { apiKey: { type: "http", scheme: "bearer", description: "A key from LP_API_KEYS" } },
      schemas: {
        Error: error,
        Teacher: js(TeacherRef, "input"),
        KitRequest: { ...js(QueryRequest, "input"), properties: { ...(js(QueryRequest, "input").properties as object), teacher: { $ref: "#/components/schemas/Teacher" } } },
        PlanRequest: { ...js(PlanRequestBody, "input"), properties: { ...(js(PlanRequestBody, "input").properties as object), teacher: { $ref: "#/components/schemas/Teacher" } } },
        Kit: js(KitSchema),
        SessionPlan: js(SessionPlanSchema),
      },
    },
    paths: {
      "/api/v1/health": {
        get: { summary: "Service status", security: [], responses: { "200": { description: "Ready" }, "503": { description: "Not ready" } } },
      },
      "/api/v1/syllabus": {
        get: {
          summary: "Subjects, books and chapters",
          parameters: [{ name: "class", in: "query", schema: { enum: ["10", "12"] } }],
          responses: { "200": { description: "{ api_version, data: { \"10\": Subject[], \"12\": Subject[] } }" }, ...errorResponses },
        },
      },
      "/api/v1/kits": {
        post: {
          summary: "Make a teaching kit",
          description:
            "data.kind is `kit` (data.kits.en / data.kits.hi are Kit objects, data.sources lists NCERT pages, data.warnings flags anything unchecked), `clarify` (ask the teacher which chapter) or `refusal` (unsafe, prompt injection or not in the Class 10/12 books). With `teacher`, kits are saved to that teacher's history and `history_id` is returned.",
          requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/KitRequest" } } } },
          responses: { "200": { description: "{ api_version, data, history_id? }" }, ...errorResponses },
        },
      },
      "/api/v1/plans": {
        post: {
          summary: "Plan a class session",
          description:
            "data.kind is `plan` (data.plan is a SessionPlan whose parts run from minute 0 to `minutes`; data.sources lists NCERT pages), `refusal` or `not_found` (data.topics names the topics not found in the books).",
          requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/PlanRequest" } } } },
          responses: { "200": { description: "{ api_version, data, history_id? }" }, ...errorResponses },
        },
      },
    },
  };
}
