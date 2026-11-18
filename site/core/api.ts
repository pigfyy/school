/* The site's API (server/app.ts) as the browser sees it. Every refusal is an ApiError with a 4xx status.
     POST /api/login            LoginRequest   -> SessionResponse (and the sid cookie)
     POST /api/logout           {}             -> MeResponse with user null
     GET  /api/me                              -> MeResponse
     GET  /api/invite/<token>                  -> InviteResponse
     POST /api/invite/<token>   InviteRequest  -> SessionResponse
     GET  /api/state/<c>/<w>                   -> StateResponse
     PUT  /api/state/<c>/<w>    SaveRequest    -> SaveResponse */
import type { WeekState } from "./store.ts";

export type ApiError = { error: string };
export type LoginRequest = { name: string; password: string };
export type SessionResponse = { user: string };
export type MeResponse = { user: string | null };
export type InviteResponse = { name: string };
export type InviteRequest = { password: string };
export type StateResponse = { data: WeekState | null; updatedAt: string | null };
export type SaveRequest = { data: WeekState };
export type SaveResponse = { updatedAt: string };
