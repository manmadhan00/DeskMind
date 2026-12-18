import { useEffect } from "react";
import { io } from "socket.io-client";
export function useLive(onChange) {
  useEffect(() => { const s = io({ transports: ["websocket", "polling"] }); s.on("ticket:new", onChange); s.on("ticket:update", onChange); return () => s.disconnect(); }, [onChange]);
}
