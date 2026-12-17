import { chat } from "../../../lib/api.mjs";
export function POST(req) {
  return chat(req);
}
