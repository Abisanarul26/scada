
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// Helper to determine if a series is an energy series
const isEnergySeries = (unit?: string): boolean => {
  if (!unit) return false;
  const energyUnits = ["kWh", "Ah", "Wh", "kVARh", "MWh", "GWh"];
  return energyUnits.some((energyUnit) =>
    unit.toLowerCase().includes(energyUnit.toLowerCase())
  );
};

// Get delay based on timeScale and whether it's for energy series
const getDelayForTimeScale = (
  timeScale: string,
  isEnergy: boolean
): number => {
  
  switch (timeScale) {
    case "1m": return 60;
    case "10m": return 600;
    case "30m": return 1800;
    case "1h": return 3600;
    case "1d": return 3600;
    
  }

  if (isEnergy) {
    // For energy series (bar charts), we need to find the specific 11:58 PM point.
    switch (timeScale) {
      case "1y": return 86400;
      case "1mo": return 3600;
      case "7d": return 0;
      case "1d": return 3600;
      default: return 3600;
    }
  } else {
    // For non-energy series (line charts)
    switch (timeScale) {
      case "1y": return 1296000;
      case "1mo": return 432000;
      case "7d": return 86400;
      case "1d": return 3600;
      default: return 60; 
    }
  }
};

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const nodeId = searchParams.get("nodeId");
  const startParam = searchParams.get("start");
  const endParam = searchParams.get("end");
  const timeScale = searchParams.get("timeScale") || "1h";
  const unit = searchParams.get("unit") || ""; // Get unit parameter to determine if it's energy data

  if (!nodeId || !startParam || !endParam) {
    return NextResponse.json(
      { error: "Missing required parameters" },
      { status: 400 }
    );
  }

  const BACKEND_URL = "http://10.1.1.180:8003";
  const isEnergy = isEnergySeries(unit);
  
  // Check if a custom delay is provided
  const customDelayParam = searchParams.get("delay");
  const isCustom = searchParams.get("custom") === "true";
  
  const delay = customDelayParam !== null ? parseInt(customDelayParam, 10) : getDelayForTimeScale(timeScale, isEnergy);

  // Parse input dates
  const startDate = new Date(startParam);
  const endDate = new Date(endParam);

  
  if (!isCustom && ["1d", "7d", "1mo", "1y", "1m", "10m", "30m", "1h"].includes(timeScale)) {
    startDate.setHours(0, 0, 0, 0);
    
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    
    if (endDate.getTime() < today.getTime() - 1000) {
        endDate.setHours(23, 59, 59, 999);
    }
  }

  // Format dates for backend (YYYY-MM-DD HH:mm:ss)
  const formatForBackend = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");
    const seconds = String(date.getSeconds()).padStart(2, "0");

    return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}`;
  };

  const formattedStart = formatForBackend(startDate);
  const formattedEnd = formatForBackend(endDate);

  // Build backend URL
  let targetUrl = `${BACKEND_URL}/read-range/${encodeURIComponent(nodeId)}`;
  targetUrl += `?start=${formattedStart}&end=${formattedEnd}`;

  if (delay !== undefined && !isNaN(delay)) {
    targetUrl += `&delay=${delay}`;
  }

  console.log(`Fetching from backend: ${targetUrl}`);
  console.log(`Time range: ${formattedStart} to ${formattedEnd}`);
  console.log(
    `TimeScale: ${timeScale}, Delay: ${delay}, IsEnergy: ${isEnergy}, Unit: ${unit}`
  );

  try {
    const timeoutDuration =
      timeScale === "1y"
        ? 45000
        : timeScale === "1mo"
        ? 30000
        : timeScale === "7d"
        ? 20000
        : 15000;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutDuration);

    const res = await fetch(targetUrl, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!res.ok) {
      console.error(`Backend error ${res.status}: ${res.statusText}`);

      // Return empty data structure for 404 (no data available)
      if (res.status === 404) {
        return NextResponse.json([
          {
            id: "no-data",
            name: "No Data Available",
            nodeId: nodeId,
            description: "No historical data available for this time range",
          },
        ]);
      }

      return NextResponse.json(
        { error: `Backend responded with ${res.status}` },
        { status: res.status }
      );
    }

    const rawData = await res.json();

    // Transform backend data to match frontend expected format
    if (Array.isArray(rawData) && rawData.length > 1) {
      const metadata = rawData[0];
      const dataPoints = rawData.slice(1);

      // For energy data in weekly/monthly/yearly views, filter for daily values
      let filteredDataPoints = dataPoints;

      if (isEnergy && ["7d", "1mo", "1y"].includes(timeScale)) {
        
        const dailyPoints = new Map<string, any>();

        dataPoints.forEach((point: any) => {
          try {
            const timestamp = parseBackendTimestamp(point.timestamp);
            const date = new Date(timestamp);
            const dateKey = `${date.getFullYear()}-${
              date.getMonth() + 1
            }-${date.getDate()}`;

            
            const targetTime = new Date(date);
            targetTime.setHours(23, 58, 0, 0);
            
           
            const diff = Math.abs(timestamp - targetTime.getTime());

            
            if (!dailyPoints.has(dateKey)) {
                dailyPoints.set(dateKey, { ...point, _diff: diff });
            } else {
                const currentBest = dailyPoints.get(dateKey);
                if (diff < currentBest._diff) {
                    dailyPoints.set(dateKey, { ...point, _diff: diff });
                }
            }
          } catch (e) {
            // Skip invalid points
          }
        });

        filteredDataPoints = Array.from(dailyPoints.values());
        console.log(
          `Using ${filteredDataPoints.length} daily points for energy data (targeting 11:58 PM)`
        );
      }

      
      const formatToLocalISO = (date: Date): string => {
        const pad = (num: number) => String(num).padStart(2, '0');
        const year = date.getFullYear();
        const month = pad(date.getMonth() + 1);
        const day = pad(date.getDate());
        const hours = pad(date.getHours());
        const minutes = pad(date.getMinutes());
        const seconds = pad(date.getSeconds());
        const ms = String(date.getMilliseconds()).padStart(3, '0');
        return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}.${ms}`;
      };

      const transformedData = filteredDataPoints
        .map((point: any) => {
          const ts = parseBackendTimestamp(point.timestamp);
          // Check for NaN
          if (!ts || isNaN(ts)) return null;
          
          return {
            timestamp: formatToLocalISO(new Date(ts)),
            value: Number(point.value) || 0,
          };
        })
        .filter((p): p is { timestamp: string; value: number } => p !== null);

      return NextResponse.json([metadata, ...transformedData]);
    }

    return NextResponse.json(rawData);
  } catch (error: any) {
    console.error("Proxy Fetch Error:", error);

    if (error.name === "AbortError") {
      return NextResponse.json(
        { error: "Request timeout - backend is taking too long to respond" },
        { status: 504 }
      );
    }

    return NextResponse.json(
      { error: "Failed to fetch from backend", details: error.message },
      { status: 500 }
    );
  }
}

// Helper function to parse backend timestamp format
function parseBackendTimestamp(dateStr: string | number): number {
  if (typeof dateStr === 'number') return dateStr;
  if (!dateStr) return NaN;
  
  try {
    // Handle multiple possible formats
    if (typeof dateStr === 'string') {
        if (dateStr.includes("/")) {
            // Format: "10/10/2025 00:00:00.000" (DD/MM/YYYY)
            // Or: "10/10/2025" (Daily agg)
            const [datePart, timePart] = dateStr.trim().split(" ");
            const [day, month, year] = datePart.split("/");
            
            // Verify parts exist
            if (!day || !month || !year) return NaN;

            // Default to 00:00:00 if no time part
            const [time, ms = "0"] = (timePart || "00:00:00").split(".");
            const [hours, minutes, seconds] = time.split(":");

            const d = new Date(
                parseInt(year, 10),
                parseInt(month, 10) - 1,
                parseInt(day, 10),
                parseInt(hours || "0", 10),
                parseInt(minutes || "0", 10),
                parseInt(seconds || "0", 10),
                parseInt(ms || "0", 10)
            );
            return d.getTime();
        } else if (dateStr.includes("T") || dateStr.includes("-")) {
            // ISO-like format
            const t = new Date(dateStr).getTime();
            if (!isNaN(t)) return t;
        }
    }
    
    
    const t = new Date(dateStr).getTime();
    return isNaN(t) ? NaN : t;
  } catch (e) {
    console.error("Failed to parse timestamp:", dateStr, e);
    return NaN;
  }
}
