// Vercel's entry for every /api/* request (vercel.json rewrites them here; request.url keeps the original path).
import { createApp } from "../server/app.ts";
import { neonDb } from "../server/db.ts";

const app = createApp(neonDb(process.env.DATABASE_URL!));
const handle = (request: Request) => app.fetch(request);
export { handle as GET, handle as POST, handle as PUT };
