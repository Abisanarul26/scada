import { NextResponse } from 'next/server';

// Since we can't easily access the singleton instance state directly across process boundaries if Next.js runs separately in dev,
// we might need a workaround. However, in production Electron, they share process or are close enough.
// Actually, in Electron, the Next.js API routes run in the renderer/server process which might be separate from the main process where MQTTService lives?
// Wait, `lib/mqtt-service.ts` runs in the Node process. Next.js API routes also run in a Node process.
// If they are the same process (custom server), it works.
// If Next.js is spawned as a child process (likely in this app's `electron-main.js`), they are separate.
// `electron-main.js` spawns `npm start` (Next.js server).
// The `MQTTService` we initialized in `lib/opcua-server.ts` runs in the **Master** process (the one handling WebSocketServer).
// The Next.js API routes run in the **Child** process (Next.js server).
// They DO NOT share the singleton.
//
// PROBLEM: Next.js API routes cannot directly control/access `MQTTService` running in the main process.
// SOLUTION: 
// 1. The Admin UI should communicate via WebSocket for status and real-time logs (already implemented in MQTTService broadcast).
// 2. For Configuration, writing to files `config/*.json` works because both share the filesystem.
// 3. For "Reload Config", the API route writes the file, but the Main Process needs to know to reload.
//    - The Main Process should watch the config files?
//    - OR the API route sends a signal? Next.js Config API -> write file -> Main Process watches file -> Reload.
//    - OR the UI sends a WebSocket message "reload-mqtt-config" -> Main Process handles it.
//
// I will implement file watching in `MQTTService` or `opcua-server.ts` OR add a WebSocket command for reloading.
// WebSocket command is cleaner and already used for other things.
//
// So, this API route might just return "OK" or basic file info, but real status comes via WS.
// I'll keep this route minimal/optional or remove it if WS is sufficient.
// Actually, for the initial load of the Page, reading status is helpful. 
// But since we can't access the real status, we rely on WS.
//
// I will skip `status/route.ts` and use WebSocket for status in the UI.
//
// I will also modify `MQTTService` to watch config files OR listen for a WS command.
// I'll add a WS command handler in `MQTTService` or `opcua-server.ts`.

export async function GET() {
    return NextResponse.json({ status: 'Use WebSocket for status' });
}
