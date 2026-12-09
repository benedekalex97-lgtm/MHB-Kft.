/// <reference types="node" />
// A Vercel a gyökér tsconfig.json-nal (böngészős típusok) ellenőrzi a függvényt, ezért a Node-típusokat itt kell behúzni.
import { handleInquiry } from '../server/inquiry-handler.js';

/**
 * Vercel-függvény: POST /api/megkereses
 * Környezeti változók (Vercel → Project → Settings → Environment Variables):
 *   RESEND_API_KEY  – a Resend API-kulcsa
 *   MAIL_FROM       – ellenőrzött feladó, pl. "Neptun Olaj weboldal <weboldal@neptunolaj.hu>"
 *   MAIL_TO         – címzett(ek), alapértelmezés: info@neptunolaj.hu
 */
export function POST(request: Request): Promise<Response> {
  return handleInquiry(request, process.env, fetch, (message) => console.error(message));
}

export function GET(request: Request): Promise<Response> {
  return handleInquiry(request, process.env);
}
