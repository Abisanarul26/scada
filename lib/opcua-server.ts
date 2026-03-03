import { WS_PORT, OPC_UA_ENDPOINT_OFFLINE, OPC_UA_ENDPOINT_ONLINE } from "@/config/constants";
import { dataPoints } from "@/config/dataPoints";
import { DataPoint } from "@/types/config";
import AlertService from "@/lib/alert-service";
import ReportingService from "@/lib/reporting-service";
import {
  OPCUAClient,
  ClientSession,
  StatusCodes,
  AttributeIds,
  MessageSecurityMode,
  SecurityPolicy,
  DataType,
  DataValue,
  BrowseDirection,
  NodeClass,
  BrowseDescription,
  NodeId,
} from "node-opcua";
import { WebSocketServer, WebSocket } from "ws";
import { promises as fs } from 'fs';
import path from 'path';
import { MQTTService } from './mqtt-service';
import { ExternalDeviceService } from './external-device-service';

const KEEP_OPCUA_ALIVE = true;
let endpointUrl: string = OPC_UA_ENDPOINT_OFFLINE;
const POLLING_INTERVAL = 3000;
const RECONNECT_DELAY = 5000;
const SESSION_TIMEOUT = 60000;
const WEBSOCKET_HEARTBEAT_INTERVAL = 30000;

// Define a type for our global OPC UA and WebSocket state
interface OpcuaServerGlobal {
  opcuaClient: OPCUAClient | null;
  opcuaSession: ClientSession | null;
  wsServer: WebSocketServer | null;
  externalDevices: Map<string, NodeJS.Timeout>;
  connectedClients: Set<WebSocket>;
  nodeDataCache: Record<string, any>;
  dataInterval: NodeJS.Timeout | null;
  isConnectingOpcua: boolean;
  isDisconnectingOpcua: boolean;
  connectionAttempts: number;
  disconnectTimeout: NodeJS.Timeout | null;
  pingIntervalId: NodeJS.Timeout | null;
  isMasterProcess: boolean;
  wsLogBuffer: string[];
}

// Extend the global NodeJS namespace
declare global {
  var _opcua_server_state: OpcuaServerGlobal | undefined;
}

// Initialize the global state object if it doesn't exist
if (!global._opcua_server_state) {
  console.log("Initializing global OPC UA/WebSocket state singleton...");
  global._opcua_server_state = {
    opcuaClient: null,
    opcuaSession: null,
    wsServer: null,
    externalDevices: new Map<string, NodeJS.Timeout>(),
    connectedClients: new Set<WebSocket>(),
    nodeDataCache: {},
    dataInterval: null,
    isConnectingOpcua: false,
    isDisconnectingOpcua: false,
    connectionAttempts: 0,
    disconnectTimeout: null,
    pingIntervalId: null,
    isMasterProcess: false,
    wsLogBuffer: [] as string[]
  };
} else {
  console.log("Re-using existing global OPC UA/WebSocket state singleton.");
}

const state = global._opcua_server_state!;

// Helper to add to WS buffer
function logToWsBuffer(msg: string) {
  if (!state.wsLogBuffer) state.wsLogBuffer = [];
  const entry = `[${new Date().toLocaleTimeString()}] ${msg}`;
  state.wsLogBuffer.unshift(entry);
  if (state.wsLogBuffer.length > 5) state.wsLogBuffer.pop();
}

// Global variable for discovery progress
export let discoveryProgressCache = {
  status: "idle",
  percentage: 0,
  details: "No discovery process has been initiated yet.",
  timestamp: Date.now()
};

const MAX_CONNECTION_ATTEMPTS = Infinity;


// Helper function to map DataType enum values to strings
function getDataTypeString(dataTypeEnumValue: number): string {
  // Check if the value exists in the DataType enum
  if (DataType[dataTypeEnumValue]) {
    return DataType[dataTypeEnumValue];
  }
  switch (dataTypeEnumValue) {
    case DataType.Float: // Typically 10
      return "Float";
    case DataType.Double: // Typically 11
      return "Double";
    case DataType.Int16: // Typically 4
      return "Int16";
    case DataType.Int32: // Typically 6
      return "Int32";
    case DataType.Boolean: // Typically 1
      return "Boolean";
    case DataType.String: // Typically 12
      return "String";
    default:
      return `Unknown (${dataTypeEnumValue})`;
  }
}

// Function to map DataType NodeId to a string (more advanced, can be expanded)
async function mapDataTypeNodeIdToString(
  dataTypeNodeId: NodeId,
  session: ClientSession
): Promise<string> {
  if (dataTypeNodeId.namespace === 0 && typeof dataTypeNodeId.value === 'number') {
    // It's a standard DataType enum value
    return getDataTypeString(dataTypeNodeId.value);
  } else {
    // For complex/custom data types, try to read its BrowseName or DisplayName
    try {
      const browseNameDataValue = await session.read({ nodeId: dataTypeNodeId, attributeId: AttributeIds.BrowseName });
      if (browseNameDataValue.statusCode.isGood() && browseNameDataValue.value?.value) {
        return browseNameDataValue.value.value.name || `CustomType (ns=${dataTypeNodeId.namespace};i=${dataTypeNodeId.value})`;
      }
      const displayNameDataValue = await session.read({ nodeId: dataTypeNodeId, attributeId: AttributeIds.DisplayName });
      if (displayNameDataValue.statusCode.isGood() && displayNameDataValue.value?.value) {
        return displayNameDataValue.value.value.text || `CustomType (ns=${dataTypeNodeId.namespace};i=${dataTypeNodeId.value})`;
      }
      return `CustomType (ns=${dataTypeNodeId.namespace};s=${dataTypeNodeId.value})`;
    } catch (error) {
      console.error(`Error reading BrowseName/DisplayName for DataType NodeId ${dataTypeNodeId.toString()}:`, error);
      return `UnknownCustomType (NodeId: ${dataTypeNodeId.toString()})`;
    }
  }
}


export interface DiscoveredDataPoint {
  name: string;
  address: string;
  initialValue: any;
  dataType: string;
}

async function browseAllNodes(session: ClientSession): Promise<DiscoveredDataPoint[]> {
  discoveryProgressCache = { status: "Starting discovery...", percentage: 5, details: "Initializing browser.", timestamp: Date.now() };
  const discoveredPoints: DiscoveredDataPoint[] = [];
  const nodesToVisit: BrowseDescription[] = [];
  let visitedCount = 0;
  const initialNodesToEstimate = 100; // Placeholder

  // Starting point: ObjectsFolder
  const rootNodeToBrowse: BrowseDescription = new BrowseDescription({
    nodeId: "ns=0;i=85", // ObjectsFolder
    browseDirection: BrowseDirection.Forward,
    includeSubtypes: true,
    nodeClassMask: 0, // Browse all node classes initially
    resultMask: 63 // All result fields
  });
  nodesToVisit.push(rootNodeToBrowse);

  const visitedNodeIds = new Set<string>();
  let totalInitialNodes = 0;

  while (nodesToVisit.length > 0) {
    const nodeToBrowse = nodesToVisit.shift();
    if (!nodeToBrowse || !nodeToBrowse.nodeId) continue;

    const nodeIdString = nodeToBrowse.nodeId.toString();
    if (visitedNodeIds.has(nodeIdString)) {
      continue;
    }
    visitedNodeIds.add(nodeIdString);
    visitedCount++;

    try {
      const browseResult = await session.browse(nodeToBrowse);

      if (visitedCount % 15 === 0 || nodesToVisit.length < 5) {
        let currentPercentage = Math.min(85, 5 + Math.floor((visitedCount / (visitedCount + nodesToVisit.length + 1)) * 80));
        if (nodesToVisit.length === 0) currentPercentage = 88;

        discoveryProgressCache = {
          status: "Browsing OPC UA structure...",
          percentage: currentPercentage,
          details: `Visited ${visitedCount} nodes. Found ${discoveredPoints.length} variables. Queue: ${nodesToVisit.length}. Current: ${nodeIdString.substring(0, 50)}...`,
          timestamp: Date.now()
        };
      }

      if (browseResult.references) {
        for (const reference of browseResult.references) {
          const discoveredNodeId = reference.nodeId;
          const discoveredNodeIdString = discoveredNodeId.toString();

          let name = reference.displayName?.text || reference.browseName?.name || "Unknown";
          if (reference.browseName?.namespaceIndex > 0) {
            name = `ns=${reference.browseName.namespaceIndex}:${name}`;
          }


          if (reference.nodeClass === NodeClass.Variable) {
            let initialValue: any = "N/A";
            let dataTypeString: string = "Unknown";

            try {
              const valueDataValue = await session.read({ nodeId: discoveredNodeId, attributeId: AttributeIds.Value });
              if (valueDataValue.statusCode.isGood() && valueDataValue.value?.value !== null && valueDataValue.value?.value !== undefined) {
                initialValue = valueDataValue.value.value;
              } else {
                initialValue = `Error: ${valueDataValue.statusCode.toString()}`;
              }
            } catch (readError: any) {
              console.error(`Error reading value for ${discoveredNodeIdString}: ${readError.message}`);
              initialValue = `Read Error: ${readError.message.substring(0, 50)}`;
            }

            try {
              const dataTypeDataValue = await session.read({ nodeId: discoveredNodeId, attributeId: AttributeIds.DataType });
              if (dataTypeDataValue.statusCode.isGood() && dataTypeDataValue.value?.value) {
                const dataTypeNodeId = dataTypeDataValue.value.value as NodeId;
                dataTypeString = await mapDataTypeNodeIdToString(dataTypeNodeId, session);
              } else {
                dataTypeString = `Error: ${dataTypeDataValue.statusCode.toString()}`;
              }
            } catch (readError: any) {
              console.error(`Error reading dataType for ${discoveredNodeIdString}: ${readError.message}`);
              dataTypeString = `Read Error: ${readError.message.substring(0, 50)}`;
            }

            discoveredPoints.push({
              name: name,
              address: discoveredNodeIdString,
              initialValue: initialValue,
              dataType: dataTypeString,
            });
          }

          if (reference.nodeClass === NodeClass.Object || reference.nodeClass === NodeClass.View) {
            if (!visitedNodeIds.has(discoveredNodeIdString)) {
              const nextNodeToBrowse: BrowseDescription = new BrowseDescription({
                nodeId: discoveredNodeId,
                browseDirection: BrowseDirection.Forward,
                includeSubtypes: true,
                nodeClassMask: 0,
                resultMask: 63
              });
              nodesToVisit.push(nextNodeToBrowse);
            }
          }
        }
      }
    } catch (browseError: any) {
      console.error(`Error browsing node ${nodeIdString}: ${browseError.message}`);
    }
  }
  console.log(`Node browsing complete. Discovered ${discoveredPoints.length} variable data points.`);
  discoveryProgressCache = { status: "Node browsing complete.", percentage: 90, details: `Found ${discoveredPoints.length} variables.`, timestamp: Date.now() };
  return discoveredPoints;
}

async function discoverAndSaveDatapoints(session: ClientSession): Promise<{ success: boolean; message: string; count: number; filePath?: string; data?: DiscoveredDataPoint[]; error?: string }> {
  discoveryProgressCache = { status: "Initiating discovery process...", percentage: 0, details: "Awaiting connection and browser setup.", timestamp: Date.now() };
  try {
    console.log("Starting datapoint discovery process...");
    const discoveredDataPoints = await browseAllNodes(session);

    if (!discoveredDataPoints || discoveredDataPoints.length === 0) {
      console.log("No datapoints found during browse operation.");
      discoveryProgressCache = { status: "No datapoints found during browse.", percentage: 100, details: "The OPC UA server browse operation completed but yielded no variable nodes.", timestamp: Date.now() };
      return { success: true, message: 'No datapoints found.', count: 0, data: [] };
    }

    discoveryProgressCache = { status: "Saving results to file...", percentage: 95, details: `Preparing to save ${discoveredDataPoints.length} discovered data points.`, timestamp: Date.now() };
    console.log(`Discovered ${discoveredDataPoints.length} datapoints. Attempting to save to file...`);
    const filePath = path.join(process.cwd(), 'config', 'discovered_datapoints.json');
    const jsonData = JSON.stringify(discoveredDataPoints, null, 2);

    try {
      await fs.writeFile(filePath, jsonData);
      console.log(`Successfully saved discovered datapoints to ${filePath}`);
      discoveryProgressCache = { status: "Datapoints discovered and saved successfully.", percentage: 100, details: `Data saved to ${filePath}. Found ${discoveredDataPoints.length} points.`, timestamp: Date.now() };
      return {
        success: true,
        message: 'Datapoints discovered and saved successfully.',
        count: discoveredDataPoints.length,
        filePath: filePath,
        data: discoveredDataPoints
      };
    } catch (fsError: any) {
      console.error(`Failed to save discovered datapoints to file at ${filePath}:`, fsError);
      discoveryProgressCache = { status: "Error during discovery.", percentage: 95, details: `File system error: ${fsError.message}`, timestamp: Date.now() };
      return {
        success: false,
        message: 'Failed to save discovered datapoints to file.',
        count: discoveredDataPoints.length,
        data: discoveredDataPoints,
        error: fsError.message
      };
    }
  } catch (browseError: any) {
    console.error("Error during datapoint discovery (browseAllNodes call):", browseError);
    discoveryProgressCache = { status: "Error during discovery.", percentage: Math.max(5, discoveryProgressCache.percentage - 20), details: `Browse error: ${browseError.message}`, timestamp: Date.now() };
    return {
      success: false,
      message: 'Error during datapoint discovery.',
      count: 0,
      error: browseError.message
    };
  }
}

const nodeIdsToMonitor = (): string[] => {
  const uniqueNodeIds = new Set<string>();
  dataPoints.forEach(dp => {
    if (dp.nodeId && dp.nodeId.trim() !== '') {
      uniqueNodeIds.add(dp.nodeId);
    }
  });
  return Array.from(uniqueNodeIds);
};

function sendToastToClient(ws: WebSocket, severity: 'success' | 'error' | 'warning' | 'info' | 'default', message: string, description?: string, duration?: number, id?: string) {
  if (ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(JSON.stringify({
        type: 'toast',
        payload: { severity, message, description, duration, id }
      }));
    } catch (err) {
      console.error("Error sending toast message to client:", err);
    }
  }
}


function initializeWebSocketEventHandlers(serverInstance: WebSocketServer) {
  console.log(`Initializing event handlers for WebSocketServer instance (PID: ${process.pid})`);
  serverInstance.on("connection", (ws, req) => {
    const clientIp = req?.socket?.remoteAddress || req?.headers['x-forwarded-for'] || 'unknown';
    const msg = `Client connected from IP: ${clientIp}`;
    console.log(msg);
    logToWsBuffer(msg);

    state.connectedClients.add(ws);
    const wsWithAlive = ws as WebSocket & { isAlive: boolean };
    wsWithAlive.isAlive = true;
    ws.on('pong', () => { wsWithAlive.isAlive = true; });

    if (Object.keys(state.nodeDataCache).length > 0) {
      try { ws.send(JSON.stringify(state.nodeDataCache)); }
      catch (err) { console.error("Error sending initial cache to new client:", err); }
    }

    if (state.connectedClients.size === 1 && !KEEP_OPCUA_ALIVE) {
      console.log("First client connected (KEEP_OPCUA_ALIVE is false), ensuring OPC UA connection.");
      if (state.disconnectTimeout) {
        clearTimeout(state.disconnectTimeout);
        state.disconnectTimeout = null;
        console.log("Client reconnected, canceling scheduled OPC UA disconnection.");
      }
      if (!state.opcuaClient && !state.isConnectingOpcua) {
        connectOPCUA().catch(err => console.error("Error in connectOPCUA from WS connection:", err));
      } else if (state.opcuaSession && !state.dataInterval) {
        startDataPolling();
      }
    }

    ws.on("message", async (message) => {
      const messageString = message.toString();
      // Only log non-ping/control messages to avoid noise? Or log all? 
      // User said "last 5 messages".
      // Let's log incoming messages briefly.
      logToWsBuffer(`RX: ${messageString.substring(0, 30)}...`);

      console.log("WebSocket: Received message:", messageString);
      let parsedMessage: any;

      try {
        parsedMessage = JSON.parse(messageString);
        if (typeof parsedMessage !== 'object' || parsedMessage === null) {
          throw new Error("Invalid message format. Expected a JSON object.");
        }
      } catch (parseError) {
        const errorMsg = "Invalid message format sent to server.";
        console.error("Failed to parse message from client:", messageString, parseError);
        sendToastToClient(ws, 'error', errorMsg);
        return;
      }

      if (parsedMessage.type === 'get-status-logs') {
        ws.send(JSON.stringify({
          type: 'status-logs-data',
          payload: {
            websocket: state.wsLogBuffer,
            mqtt: MQTTService.getInstance().getStatus().logs || [],
            external: ExternalDeviceService.getInstance().getLogs() || [],
            // DB logs are client-side so we don't send them here, 
            // OR we could send server-side api logs if we had them.
            // We'll stick to these 3 for server-side.
          }
        }));
        return;
      }

      if (parsedMessage.type === 'save-sld-widget-layout' && parsedMessage.payload) {
        const { key, layout } = parsedMessage.payload;
        console.log(`Received SLD layout save request for key: ${key}`);
        const layoutsDir = path.join(process.cwd(), 'config', 'layouts');
        const filePath = path.join(layoutsDir, `${key}.json`);

        try {
          await fs.mkdir(layoutsDir, { recursive: true });
          await fs.writeFile(filePath, JSON.stringify(layout, null, 2));
          ws.send(JSON.stringify({
            type: 'layout-saved-confirmation',
            payload: { key, message: 'SLD Layout saved successfully server-side.' }
          }));
          sendToastToClient(ws, 'success', `Layout for '${layout.layoutId}' saved successfully.`);
        } catch (saveError: any) {
          const errorMsg = `Failed to save SLD layout for '${key}': ${saveError.message}`;
          console.error(errorMsg);
          ws.send(JSON.stringify({
            type: 'layout-save-error',
            payload: { key, error: `Failed to save SLD layout: ${saveError.message}` }
          }));
          sendToastToClient(ws, 'error', errorMsg);
        }
        return;
      } else if (parsedMessage.type === 'get-layout' && parsedMessage.payload) {
        const { key } = parsedMessage.payload;
        console.log(`Received request for SLD layout: ${key}`);
        const layoutsDir = path.join(process.cwd(), 'config', 'layouts');
        const filePath = path.join(layoutsDir, `${key}.json`);

        try {
          const content = await fs.readFile(filePath, 'utf-8');
          const layout = JSON.parse(content);
          ws.send(JSON.stringify({
            type: 'layout-data',
            payload: { key, layout }
          }));
        } catch (error: any) {
          console.error(`Failed to get SLD layout for key ${key}:`, error);
          ws.send(JSON.stringify({
            type: 'layout-error',
            payload: { key, error: `Layout not found.` }
          }));
        }
        return;
      }
      else if (parsedMessage.type === 'get-all-sld-layouts') {
        console.log('Received request for all SLD layouts.');
        const layoutsDir = path.join(process.cwd(), 'config', 'layouts');
        try {
          await fs.mkdir(layoutsDir, { recursive: true });
          const files = await fs.readdir(layoutsDir);
          const layouts: Record<string, any> = {};
          for (const file of files) {
            if (path.extname(file) === '.json') {
              const filePath = path.join(layoutsDir, file);
              const content = await fs.readFile(filePath, 'utf-8');
              const layout = JSON.parse(content);
              layouts[layout.layoutId] = layout;
            }
          }
          ws.send(JSON.stringify({
            type: 'all-sld-layouts',
            payload: layouts
          }));
        } catch (error: any) {
          console.error('Failed to get all SLD layouts:', error);
          sendToastToClient(ws, 'error', 'Failed to retrieve SLD layouts.');
        }
        return;
      } else if (parsedMessage.type === 'delete-sld-layout' && parsedMessage.payload) {
        const { key } = parsedMessage.payload;
        console.log(`Received SLD layout delete request for key: ${key}`);
        const layoutsDir = path.join(process.cwd(), 'config', 'layouts');
        const filePath = path.join(layoutsDir, `${key}.json`);

        try {
          await fs.unlink(filePath);
          ws.send(JSON.stringify({
            type: 'layout-deleted-confirmation',
            payload: { key, message: 'SLD Layout deleted successfully.' }
          }));
          sendToastToClient(ws, 'success', `Layout '${key.replace('sld_', '')}' deleted successfully.`);
        } catch (deleteError: any) {
          const errorMsg = `Failed to delete SLD layout for '${key}': ${deleteError.message}`;
          console.error(errorMsg);
          ws.send(JSON.stringify({
            type: 'layout-delete-error',
            payload: { key, error: `Failed to delete SLD layout: ${deleteError.message}` }
          }));
          sendToastToClient(ws, 'error', errorMsg);
        }
        return;
      } else if (parsedMessage.type === 'controlWrite' && parsedMessage.payload && typeof parsedMessage.payload === 'object') {
        const controlPayload = parsedMessage.payload;
        const dataPointIdsFromPayload = Object.keys(controlPayload);

        if (dataPointIdsFromPayload.length === 0) {
          const msg = "ControlWrite payload is empty.";
          console.warn("Received controlWrite with empty payload.");
          sendStatusToClient(ws, 'error', 'N/A', msg);
          sendToastToClient(ws, 'warning', msg);
          return;
        }

        const dataPointIdFromKey = dataPointIdsFromPayload[0];
        const value = controlPayload[dataPointIdFromKey];

        const dataPointConfig = dataPoints.find(dp => dp.id === dataPointIdFromKey);

        if (!dataPointConfig) {
          const msg = `DataPoint ID '${dataPointIdFromKey}' (from payload key) not configured for control.`;
          console.error(msg);
          sendStatusToClient(ws, 'error', dataPointIdFromKey, msg);
          sendToastToClient(ws, 'error', msg);
          return;
        }

        const opcUaNodeId = dataPointConfig.nodeId;
        if (!opcUaNodeId || opcUaNodeId.trim() === '') {
          const msg = `OPC UA Node ID is missing for DataPoint '${dataPointConfig.name || dataPointIdFromKey}'. Cannot write.`;
          console.error(msg);
          sendStatusToClient(ws, 'error', dataPointIdFromKey, msg);
          sendToastToClient(ws, 'error', msg);
          return;
        }
        console.log(`ControlWrite: Processing DataPoint ID '${dataPointIdFromKey}', targeting OPC UA Node ID '${opcUaNodeId}' with value: ${value}`);

        if (!state.isMasterProcess || !state.opcuaClient || !state.opcuaSession) {
          const msg = `Cannot perform control: OPC UA is not connected or this is not the master process. Please try again shortly.`;
          console.error(`OPC UA write failed for Node ID ${opcUaNodeId}: Session not active or not master process.`);
          sendStatusToClient(ws, 'error', opcUaNodeId, 'OPC UA session not active or client disconnected.');
          sendToastToClient(ws, 'error', msg);
          if (state.isMasterProcess && !state.isConnectingOpcua && (!state.opcuaClient || !state.opcuaSession)) {
            attemptReconnect("controlWrite_attempt_no_session_or_client");
          }
          return;
        }

        let opcuaDataType: DataType;
        switch (dataPointConfig.dataType) {
          case 'Boolean': opcuaDataType = DataType.Boolean; break;
          case 'Float': opcuaDataType = DataType.Float; break;
          case 'Double': opcuaDataType = DataType.Double; break;
          case 'Int16': opcuaDataType = DataType.Int16; break;
          case 'Int32': opcuaDataType = DataType.Int32; break;
          case 'UInt16': opcuaDataType = DataType.UInt16; break;
          case 'UInt32': opcuaDataType = DataType.UInt32; break;
          case 'String': opcuaDataType = DataType.String; break;
          default:
            const msg = `Unsupported data type '${dataPointConfig.dataType}' for writing to '${dataPointConfig.name || opcUaNodeId}'.`;
            console.error(msg);
            sendStatusToClient(ws, 'error', opcUaNodeId, msg);
            sendToastToClient(ws, 'error', msg);
            return;
        }

        const nodeToWrite = { nodeId: opcUaNodeId, attributeId: AttributeIds.Value, value: new DataValue({ value: { dataType: opcuaDataType, value } }) };

        try {
          console.log(`Attempting to write via controlWrite to OPC UA Node ID ${opcUaNodeId} with value:`, value);
          const statusCode = await state.opcuaSession!.write(nodeToWrite);
          if (statusCode.isGood()) {
            const successMsg = `Successfully wrote value ${value} to '${dataPointConfig.name || opcUaNodeId}'.`;
            console.log(successMsg);
            sendStatusToClient(ws, 'success', opcUaNodeId, successMsg);
            sendToastToClient(ws, 'success', successMsg);

            const immediateUpdate: Record<string, any> = {};
            const factor = dataPointConfig.factor ?? 1;
            let displayValue = value;
            if (typeof value === 'number') {
              const decimalPlaces = dataPointConfig.decimalPlaces ?? 2;
              displayValue = !Number.isInteger(value * factor) ? parseFloat((value * factor).toFixed(decimalPlaces)) : value * factor;
            }
            if (state.nodeDataCache[opcUaNodeId] !== displayValue) {
              state.nodeDataCache[opcUaNodeId] = displayValue;
              immediateUpdate[opcUaNodeId] = displayValue;
              broadcast(JSON.stringify(immediateUpdate));
            }
          } else {
            const errorMsg = `OPC UA write failed for '${dataPointConfig.name || opcUaNodeId}': ${statusCode.toString()}`;
            console.error(errorMsg);
            sendStatusToClient(ws, 'error', opcUaNodeId, errorMsg);
            sendToastToClient(ws, 'error', errorMsg);
          }
        } catch (writeError: any) {
          const errorMsg = `OPC UA write error for '${dataPointConfig.name || opcUaNodeId}': ${writeError?.message || 'Unknown'}`;
          console.error(errorMsg);
          sendStatusToClient(ws, 'error', opcUaNodeId, errorMsg);
          sendToastToClient(ws, 'error', errorMsg);
          if (writeError?.message?.includes("BadSession") || writeError?.message?.includes("BadNotConnected")) {
            state.opcuaSession = null; stopDataPolling(); attemptReconnect("controlWrite_error_session_lost");
          }
        }
        return;
      }
      else if (Object.keys(parsedMessage).length === 1 && parsedMessage.type === undefined) {
        const nodeId = Object.keys(parsedMessage)[0];
        const value = parsedMessage[nodeId];
        console.log(`Handling direct write for Node ID ${nodeId} with value: ${value}`);

        if (!state.isMasterProcess || !state.opcuaClient || !state.opcuaSession) {
          const msg = `(Direct Write) OPC UA is not connected or this is not the master process. Cannot write.`;
          console.error(msg);
          sendStatusToClient(ws, 'error', nodeId, 'OPC UA session not active or client disconnected.');
          sendToastToClient(ws, 'error', msg);
          if (state.isMasterProcess && !state.isConnectingOpcua && (!state.opcuaClient || !state.opcuaSession)) {
            attemptReconnect("direct_write_attempt_no_session_or_client");
          }
          return;
        }

        const dataPointConfig = dataPoints.find(dp => dp.nodeId === nodeId);
        if (!dataPointConfig) {
          const msg = `(Direct Write) Node ID '${nodeId}' not configured.`;
          console.error(msg);
          sendStatusToClient(ws, 'error', nodeId, msg);
          sendToastToClient(ws, 'error', msg);
          return;
        }

        let opcuaDataType: DataType;
        switch (dataPointConfig.dataType) {
          case 'Boolean': opcuaDataType = DataType.Boolean; break;
          case 'Float': opcuaDataType = DataType.Float; break;
          case 'Double': opcuaDataType = DataType.Double; break;
          case 'Int16': opcuaDataType = DataType.Int16; break;
          case 'Int32': opcuaDataType = DataType.Int32; break;
          case 'UInt16': opcuaDataType = DataType.UInt16; break;
          case 'UInt32': opcuaDataType = DataType.UInt32; break;
          case 'String': opcuaDataType = DataType.String; break;
          default:
            const msg = `(Direct Write) Unsupported data type '${dataPointConfig.dataType}' for writing to ${dataPointConfig.name || nodeId}`;
            console.error(msg);
            sendStatusToClient(ws, 'error', nodeId, msg);
            sendToastToClient(ws, 'error', msg);
            return;
        }
        const nodeToWrite = { nodeId, attributeId: AttributeIds.Value, value: new DataValue({ value: { dataType: opcuaDataType, value } }) };
        try {
          const statusCode = await state.opcuaSession!.write(nodeToWrite);
          if (statusCode.isGood()) {
            const successMsg = `(Direct Write) Successfully wrote ${value} to '${dataPointConfig.name || nodeId}'.`;
            console.log(successMsg);
            sendStatusToClient(ws, 'success', nodeId, successMsg);
            sendToastToClient(ws, 'success', successMsg);

            const immediateUpdate: Record<string, any> = {};
            const factor = dataPointConfig.factor ?? 1;
            let displayValue = value;
            if (typeof value === 'number') {
              const decimalPlaces = dataPointConfig.decimalPlaces ?? 2;
              displayValue = !Number.isInteger(value * factor) ? parseFloat((value * factor).toFixed(decimalPlaces)) : value * factor;
            }
            if (state.nodeDataCache[nodeId] !== displayValue) {
              state.nodeDataCache[nodeId] = displayValue;
              immediateUpdate[nodeId] = displayValue;
              broadcast(JSON.stringify(immediateUpdate));
            }
          } else {
            const errorMsg = `(Direct Write) OPC UA write failed for '${dataPointConfig.name || nodeId}': ${statusCode.toString()}`;
            console.error(errorMsg);
            sendStatusToClient(ws, 'error', nodeId, errorMsg);
            sendToastToClient(ws, 'error', errorMsg);
          }
        } catch (writeError: any) {
          const errorMsg = `(Direct Write) OPC UA write error for '${dataPointConfig.name || nodeId}': ${writeError?.message || 'Unknown'}`;
          console.error(errorMsg);
          sendStatusToClient(ws, 'error', nodeId, errorMsg);
          sendToastToClient(ws, 'error', errorMsg);
          if (writeError?.message?.includes("BadSession") || writeError?.message?.includes("BadNotConnected")) {
            state.opcuaSession = null; stopDataPolling(); attemptReconnect("direct_write_error_session_lost");
          }
        }
      } else if (parsedMessage.type === 'broadcast-request') {
        // Internal or external broadcast request
        const { id, data } = parsedMessage.payload || {};
        if (id && data) {
          handleExternalData(id, data, serverInstance);
        }
      } else if (parsedMessage.type === 'mqtt-get-status') {
        const { status, error } = MQTTService.getInstance().getStatus();
        ws.send(JSON.stringify({ type: 'mqtt-status', payload: { status, error } }));
      } else if (parsedMessage.type === 'admin-announcement' && parsedMessage.payload) {
        const { message, severity } = parsedMessage.payload;
        console.log(`Broadcasting Admin Announcement: ${message} (${severity})`);

        // Broadcast as a toast to all clients
        broadcast(JSON.stringify({
          type: 'toast',
          payload: {
            message: `Admin: ${message}`,
            options: {
              duration: 10000,
              id: `admin-${Date.now()}`,
              description: "System Announcement"
            }
          }
        }));

        // Confirmation to sender
        sendToastToClient(ws, 'success', 'Announcement Sent');

      } else if (parsedMessage.type === 'reload-mqtt-config') {
        console.log("Received request to reload MQTT configuration.");
        try {
          await MQTTService.getInstance().reloadConfig();
          sendToastToClient(ws, 'success', 'MQTT Configuration reloaded successfully.');
        } catch (err: any) {
          console.error("Failed to reload MQTT config:", err);
          sendToastToClient(ws, 'error', 'Failed to reload MQTT configuration.');
        }
      } else {
        const errorMsg = 'Unhandled message format or type on server.';
        console.warn("Received message in unhandled format or type:", parsedMessage);
        // SILENT: Do not send error toast to client for unhandled messages to avoid spamming user
        ws.send(JSON.stringify({ status: 'error', error: errorMsg }));
      }
    });

    ws.on("close", () => {
      console.log(`Client disconnected from WebSocket. IP: ${clientIp}. Remaining clients: ${state.connectedClients.size - 1}`);
      state.connectedClients.delete(ws);
      if (state.connectedClients.size === 0 && !KEEP_OPCUA_ALIVE && (state.opcuaClient || state.opcuaSession)) {
        const DISCONNECT_DELAY = 5000;
        console.log(`Last client disconnected, scheduling OPC UA disconnect in ${DISCONNECT_DELAY / 1000}s.`);
        if (state.disconnectTimeout) clearTimeout(state.disconnectTimeout);
        state.disconnectTimeout = setTimeout(() => {
          console.log("Executing scheduled OPC UA disconnection.");
          disconnectOPCUA().catch(err => console.error("Error during scheduled OPCUA disconnect:", err));
          state.disconnectTimeout = null;
        }, DISCONNECT_DELAY);
      }
    });

    ws.on("error", (error) => {
      console.error(`WebSocket client error. IP: ${clientIp}:`, error);
      state.connectedClients.delete(ws);
      ws.terminate();
      if (state.connectedClients.size === 0 && !KEEP_OPCUA_ALIVE && (state.opcuaClient || state.opcuaSession)) {
        const DISCONNECT_DELAY = 5000;
        console.log(`Last client errored out, scheduling OPC UA disconnect in ${DISCONNECT_DELAY / 1000}s.`);
        if (state.disconnectTimeout) clearTimeout(state.disconnectTimeout);
        state.disconnectTimeout = setTimeout(() => {
          console.log("Executing scheduled OPC UA disconnection after client error.");
          disconnectOPCUA().catch(err => console.error("Error during scheduled OPCUA disconnect after error:", err));
          state.disconnectTimeout = null;
        }, DISCONNECT_DELAY);
      }
    });
  });

  serverInstance.on("error", (error) => {
    console.error("WebSocket Server instance error:", error);
  });

  if (state.pingIntervalId) {
    clearInterval(state.pingIntervalId);
  }

  state.pingIntervalId = setInterval(() => {
    serverInstance.clients.forEach(clientWs => {
      const wsClient = clientWs as WebSocket & { isAlive: boolean };
      if (wsClient.isAlive === false) {
        console.log("Client not responding to ping, terminating.");
        return wsClient.terminate();
      }
      wsClient.isAlive = false;
      wsClient.ping();
    });
  }, WEBSOCKET_HEARTBEAT_INTERVAL);
}


async function ensureWebSocketServerInitialized() {
  if (!state.wsServer) {
    console.log(`Attempting to initialize WebSocket server on port ${WS_PORT} for PID: ${process.pid}`);
    await new Promise<void>((resolve) => {
      const tempServer = new WebSocketServer({ port: WS_PORT });

      tempServer.on('listening', async () => {
        console.log(`PID: ${process.pid} successfully bound to port ${WS_PORT}. This process is now the master.`);
        state.wsServer = tempServer;
        state.isMasterProcess = true; // Set this process as the master
        initializeWebSocketEventHandlers(state.wsServer);

        // Initialize Alert Service
        console.log("Initializing Alert Service...");
        AlertService.setBroadcastCallback((type, payload) => {
          broadcast(JSON.stringify({ type, payload }));
        });
        // We load config async but don't strictly await it blocking the whole server bind,
        // but for ensuring rules are ready before data, it's good to await.
        // Since ensureWebSocketServerInitialized is async, we can await.
        await AlertService.reloadConfig();

        // Only the master process should connect to the OPC UA server
        if (KEEP_OPCUA_ALIVE && (!state.opcuaClient || !state.opcuaSession) && !state.isConnectingOpcua) {
          console.log("Master process is ensuring OPC UA connection due to KEEP_OPCUA_ALIVE.");
          connectOPCUA().catch(err => console.error("Error during initial OPC UA connection in master process:", err));
        }

        // Initialize MQTT Service
        try {
          console.log("Initializing MQTT Service...");
          MQTTService.getInstance().connect();
        } catch (mqttErr) {
          console.error("Failed to start MQTT Service:", mqttErr);
        }

        // Initialize External Device Service
        try {
          console.log("Initializing External Device Service...");
          ExternalDeviceService.getInstance();
        } catch (extErr) {
          console.error("Failed to start External Device Service:", extErr);
        }

        resolve();
      });

      tempServer.on('error', (error: any) => {
        if (error.code === 'EADDRINUSE') {
          console.log(`PID: ${process.pid} failed to bind to port ${WS_PORT}. This is a worker process.`);
          state.isMasterProcess = false;
        } else {
          console.error(`PID: ${process.pid} encountered an unexpected error when starting WebSocket server:`, error);
        }
        try { tempServer.close(); } catch (e) { }
        resolve();
      });
    });
  }

  // This part is now handled within the 'listening' event to ensure only the master connects.
}


async function connectOPCUA() {
  if (!state.isMasterProcess) {
    console.log(`PID: ${process.pid} is a worker process, skipping OPC UA connection.`);
    return;
  }
  endpointUrl = OPC_UA_ENDPOINT_OFFLINE;
  if (state.opcuaClient && state.opcuaSession) {
    console.log("OPC UA session already active and client presumed connected.");
    if (!state.dataInterval) startDataPolling();
    return;
  }
  if (state.isConnectingOpcua || state.isDisconnectingOpcua) {
    console.log("OPC UA connection/disconnection already in progress.");
    return;
  }

  state.isConnectingOpcua = true;
  state.connectionAttempts++;
  console.log(`Attempting to connect to OPC UA server (attempt ${state.connectionAttempts}): ${endpointUrl}`);

  try {
    if (!state.opcuaClient) {
      console.log("Creating new OPCUAClient instance.");
      state.opcuaClient = OPCUAClient.create({
        endpointMustExist: false,
        connectionStrategy: { maxRetry: 0, initialDelay: RECONNECT_DELAY, maxDelay: RECONNECT_DELAY * 2 },
        keepSessionAlive: true,
        securityMode: MessageSecurityMode.None,
        securityPolicy: SecurityPolicy.None,
        requestedSessionTimeout: SESSION_TIMEOUT,
        clientName: `AVR&D_Solar_Power_Plant_Dashboard-PID${process.pid}`
      });
      state.opcuaClient.on("backoff", (retry, delay) => console.log(`OPC UA internal backoff: retry ${retry} in ${delay}ms (Note: custom retry logic is primary)`));
      state.opcuaClient.on("connection_lost", () => { console.error("OPC UA CEvt: Connection lost."); state.opcuaSession = null; stopDataPolling(); attemptReconnect("connection_lost_event"); });
      state.opcuaClient.on("connection_reestablished", () => {
        console.log("OPC UA CEvt: Connection re-established.");
        if (!state.opcuaSession) { console.log("Re-creating session after re-established connection."); createSessionAndStartPolling(); }
      });
      state.opcuaClient.on("close", (err?: Error) => { console.log(`OPC UA CEvt: Connection closed. Error: ${err ? err.message : 'No error info'}`); state.opcuaSession = null; stopDataPolling(); });
      state.opcuaClient.on("timed_out_request", (request) => console.warn("OPC UA CEvt: Request timed out:", request?.toString().substring(0, 100)));
    }

    if (!state.opcuaClient) throw new Error("OPC UA client somehow still not initialized.");

    await state.opcuaClient.connect(endpointUrl);
    console.log("OPC UA client connected to:", endpointUrl);
    await createSessionAndStartPolling();
  } catch (err: any) {
    console.error(`Failed to connect OPC UA client to ${endpointUrl}:`, err.message);
    if (endpointUrl === OPC_UA_ENDPOINT_OFFLINE && OPC_UA_ENDPOINT_ONLINE && (OPC_UA_ENDPOINT_ONLINE as string) !== (OPC_UA_ENDPOINT_OFFLINE as string)) {
      console.log("Falling back to online OPC UA endpoint...");
      endpointUrl = OPC_UA_ENDPOINT_ONLINE;
      try {
        if (state.opcuaClient) {
          await state.opcuaClient.connect(endpointUrl);
          console.log("OPC UA client connected to fallback:", endpointUrl);
          await createSessionAndStartPolling();
        } else {
          console.error("OPC UA Client became null before fallback connection attempt.");
          attemptReconnect("fallback_client_null_state");
        }
      } catch (fallbackErr: any) {
        console.error("Failed to connect to fallback OPC UA:", fallbackErr.message);
        attemptReconnect("fallback_failure");
      }
    } else {
      attemptReconnect("initial_or_online_failure");
    }
  } finally {
    state.isConnectingOpcua = false;
  }
}

function attemptReconnect(reason: string) {
  const shouldAttempt = (state.connectedClients.size > 0 || KEEP_OPCUA_ALIVE) && !state.isDisconnectingOpcua;
  if (!shouldAttempt) {
    if (state.isDisconnectingOpcua) console.log("Not attempting reconnect: OPC UA disconnection is in progress.");
    else console.log("Not attempting reconnect: No clients and KEEP_OPCUA_ALIVE is false.");
    return;
  }
  if (state.isConnectingOpcua) {
    console.log("Not attempting reconnect: Connection attempt already in progress.");
    return;
  }
  if (state.connectionAttempts >= MAX_CONNECTION_ATTEMPTS && MAX_CONNECTION_ATTEMPTS !== Infinity) {
    console.warn("Max OPC UA reconnect attempts reached. Not attempting further auto-reconnects.");
    return;
  }

  console.log(`Scheduling OPC UA reconnect due to: ${reason}. Will try in ${RECONNECT_DELAY / 1000}s.`);
  if (state.disconnectTimeout) {
    clearTimeout(state.disconnectTimeout);
    state.disconnectTimeout = null;
  }
  setTimeout(() => {
    connectOPCUA().catch(err => console.error("Error from scheduled connectOPCUA:", err));
  }, RECONNECT_DELAY);
}

async function createSessionAndStartPolling() {
  if (!state.opcuaClient) {
    console.log("Cannot create session: OPC UA client non-existent.");
    attemptReconnect("session_creation_no_client");
    return;
  }
  if (state.opcuaSession) {
    console.log("OPC UA Session already exists. Ensuring polling is active.");
    if (!state.dataInterval) startDataPolling();
    return;
  }
  if (state.dataInterval) { console.log("Polling was active without session. Stopping polling before creating new session."); stopDataPolling(); }

  try {
    state.opcuaSession = await state.opcuaClient.createSession();
    console.log(`OPC UA session created. SessionId: ${state.opcuaSession.sessionId.toString()}`);
    state.connectionAttempts = 0;

    state.opcuaSession.on("session_closed", (statusCode) => {
      console.warn(`OPC UA SEvt: Session closed. Status: ${statusCode.toString()}`);
      state.opcuaSession = null;
      stopDataPolling();
      attemptReconnect("session_closed_event");
    });
    state.opcuaSession.on("keepalive", (state) => {/*console.log("OPC UA SEvt: Session keepalive:", state.toString());*/ });
    state.opcuaSession.on("keepalive_failure", (state) => {
      console.error("OPC UA SEvt: Session keepalive failure:", state ? state.toString() : "No state info");
      state.opcuaSession = null; stopDataPolling(); attemptReconnect("keepalive_failure_event");
    });
    startDataPolling();
  } catch (err: any) {
    console.error("Failed to create OPC UA session:", err.message);
    state.opcuaSession = null;
    attemptReconnect("session_creation_failure");
  }
}

function startDataPolling() {
  if (state.dataInterval) { return; }
  if (!state.opcuaSession) { console.log("Polling not started: No OPC UA session."); return; }
  const monitorIds = nodeIdsToMonitor();
  if (monitorIds.length === 0) { console.log("No nodes configured to monitor. Polling will not start effectively."); return; }

  console.log(`Starting data polling for ${monitorIds.length} nodes...`);
  state.dataInterval = setInterval(async () => {
    if (!state.opcuaClient || !state.opcuaSession) {
      console.warn("No client or session in poll cycle, stopping polling.");
      stopDataPolling();
      attemptReconnect("session_or_client_missing_in_poll");
      return;
    }
    try {
      const nodesToRead = monitorIds.map(nodeId => ({ nodeId, attributeId: AttributeIds.Value }));
      if (nodesToRead.length === 0) return;

      const dataValues = await state.opcuaSession.read(nodesToRead);
      const currentDataBatch: Record<string, any> = {};
      let changed = false;

      dataValues.forEach((dataValue, index) => {
        const nodeId = nodesToRead[index].nodeId;
        let newValue: any = state.nodeDataCache[nodeId] !== undefined ? state.nodeDataCache[nodeId] : "Error";
        let readSuccess = false;

        if (dataValue.statusCode.isGood() && dataValue.value?.value !== null && dataValue.value?.value !== undefined) {
          const rawValue = dataValue.value.value;
          const dataPoint = dataPoints.find(p => p.nodeId === nodeId);
          const factor = dataPoint?.factor ?? 1;
          const decimalPlaces = dataPoint?.decimalPlaces ?? 2;

          if (typeof rawValue === "number") {
            if (dataPoint?.dataType === 'Float' || dataPoint?.dataType === 'Double' || (dataPoint?.dataType === undefined && !Number.isInteger(rawValue * factor))) {
              newValue = parseFloat((rawValue * factor).toFixed(decimalPlaces));
            } else {
              newValue = Math.round(rawValue * factor);
            }
          } else { newValue = rawValue; }
          readSuccess = true;
        } else {
          if (dataValue.statusCode !== StatusCodes.BadNodeIdUnknown && dataValue.statusCode !== StatusCodes.BadNodeIdInvalid) {
            // console.warn(`Failed to read NodeId ${nodeId}: ${dataValue.statusCode.toString()}`);
          }
          if (!readSuccess && state.nodeDataCache[nodeId] !== "Error") { newValue = "Error"; }
        }

        if (state.nodeDataCache[nodeId] !== newValue || !(nodeId in state.nodeDataCache)) {
          state.nodeDataCache[nodeId] = newValue;
          currentDataBatch[nodeId] = newValue;
          changed = true;
        }
      });


      if (changed && Object.keys(currentDataBatch).length > 0) {
        // Trigger Alert Evaluation
        try {
          AlertService.evaluateData(currentDataBatch);
          ReportingService.updateData(currentDataBatch);
        } catch (alertErr) {
          console.error("Error evaluating alerts:", alertErr);
        }

        if (state.connectedClients.size > 0) {
          broadcast(JSON.stringify(currentDataBatch));
        }
      }
    } catch (err: any) {
      console.error("Error during OPC UA read poll:", err.message);
      if (err.message?.includes("BadSession") || err.message?.includes("BadNotConnected") || err.message?.includes("Socket is closed") || err.message?.includes("BadSecureChannelClosed")) {
        console.error("OPC UA Session/Connection error during poll. Will attempt to reconnect.");
        if (state.opcuaSession) state.opcuaSession = null;
        stopDataPolling();
        attemptReconnect("polling_error_session_connection");
      }
    }
  }, POLLING_INTERVAL);
}

function stopDataPolling() {
  if (state.dataInterval) { clearInterval(state.dataInterval); state.dataInterval = null; console.log("Data polling stopped."); }
}

function broadcast(data: string, serverInstance: WebSocketServer | null = state.wsServer) {
  if (!serverInstance) { return; }
  if (serverInstance.clients.size === 0) { return; }
  serverInstance.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      try { client.send(data); }
      catch (err) { console.error("Error sending data to client during broadcast:", err); }
    }
  });
}

async function handleExternalData(id: string, data: any, serverInstance?: WebSocketServer): Promise<void> {
  const effectiveServer = serverInstance || state.wsServer;
  console.log(`handleExternalData called for ${id}. Effective server available: ${!!effectiveServer}`);

  if (!effectiveServer) {
    // If we are not the WebSocket server (e.g. running in a different Next.js worker),
    // we need to send this data to the actual server via WebSocket client.
    return new Promise((resolve, reject) => {
      console.log(`Connecting to local WebSocket server at ws://localhost:${WS_PORT} to forward data...`);
      const client = new WebSocket(`ws://localhost:${WS_PORT}`);
      client.on('open', () => {
        console.log("Connected to local WebSocket for forwarding.");
        try {
          client.send(JSON.stringify({
            type: 'broadcast-request',
            payload: { id, data }
          }), (err) => {
            if (err) {
              console.error("Error sending forwarded data:", err);
              reject(err);
            } else {
              console.log("Forwarded data sent successfully.");
              client.close();
              resolve();
            }
          });
        } catch (err) {
          console.error("Exception sending forwarded data:", err);
          reject(err);
        }
      });
      client.on('error', (err) => {
        console.error("Failed to forward external data to WebSocket server:", err.message);
        reject(err);
      });
    });
  }

  console.log(`Processing external data locally (Server Side) for ${id}.`);

  // Process data via External Device Service
  ExternalDeviceService.getInstance().processData(id, data);

  // Trigger Alert Evaluation for External Data
  try {
    AlertService.evaluateData(data);
    ReportingService.updateData(data);
  } catch (e) {
    console.error("Error evaluating external data alerts:", e);
  }

  // Update status
  if (state.externalDevices.has(id)) {
    clearTimeout(state.externalDevices.get(id)!);
  } else {
    // New device or reconnected
    broadcast(JSON.stringify({ type: 'external-device-status', payload: { id, active: true } }), effectiveServer);
  }

  // Set timeout to mark as disconnected
  const timeout = setTimeout(() => {
    state.externalDevices.delete(id);
    broadcast(JSON.stringify({ type: 'external-device-status', payload: { id, active: false } }), effectiveServer); // Note: timeout callback might run when effectiveServer (arg) is lost if it was weak ref, but here it is closure captured.
    // However, if effectiveServer came from argument, it is good.
    // But if wsServer is null in global scope, we rely on captured `effectiveServer`.
    // Wait, `setTimeout` is async. `effectiveServer` will be preserved in closure.
  }, 10000); // 10 seconds timeout

  state.externalDevices.set(id, timeout);
}

function sendStatusToClient(client: WebSocket, status: 'success' | 'error', nodeId: string, message?: string) {
  if (client.readyState === WebSocket.OPEN) {
    try { client.send(JSON.stringify({ status, nodeId, message })); }
    catch (err) { console.error(`Error sending status for ${nodeId} to client:`, err); }
  }
}

async function disconnectOPCUA() {
  if (state.isDisconnectingOpcua) {
    console.log("OPC UA disconnection already in progress.");
    return;
  }
  if (!state.opcuaClient && !state.opcuaSession) {
    console.log("OPC UA already disconnected or never connected.");
    return;
  }

  state.isDisconnectingOpcua = true;
  console.log("Disconnecting OPC UA client and session...");
  stopDataPolling();

  if (state.opcuaSession) {
    try {
      console.log("Closing OPC UA session...");
      await state.opcuaSession.close(true);
      console.log("OPC UA session closed.");
    } catch (err: any) {
      console.error("Error closing OPC UA session:", err.message);
    } finally {
      state.opcuaSession = null;
    }
  }

  if (state.opcuaClient) {
    try {
      console.log("Disconnecting OPC UA client...");
      await state.opcuaClient.disconnect();
      console.log("OPC UA client disconnected.");
    } catch (err: any) {
      console.error("Error disconnecting OPC UA client:", err.message);
    } finally {
      state.opcuaClient = null;
      state.connectionAttempts = 0;
    }
  }
  state.isDisconnectingOpcua = false;
  console.log("OPC UA disconnection process finished.");
}

(async () => {
  if (typeof process !== 'undefined' && process.pid) {
    console.log(`API Route Module Loaded (PID: ${process.pid}). Ensuring WebSocket Server and OPC UA (if KEEP_ALIVE) are initialized.`);
    try {
      await ensureWebSocketServerInitialized();
    } catch (error) {
      console.error("Error during initial server setup:", error);
    }
  }
})();

async function gracefulShutdown(signal: string) {
  console.log(`Received ${signal}. Initiating graceful shutdown (PID: ${process.pid})...`);
  if (state.disconnectTimeout) clearTimeout(state.disconnectTimeout);

  if (state.pingIntervalId) { clearInterval(state.pingIntervalId); console.log("Cleared WebSocket ping interval."); state.pingIntervalId = null; }

  const shutdownPromises: Promise<void>[] = [];

  const closeWebSocketServer = (server: WebSocketServer | null, name: string): Promise<void> => {
    return new Promise((resolve) => {
      if (server) {
        console.log(`Closing ${name} WebSocket server...`);
        let activeClients = 0;
        server.clients.forEach(client => {
          if (client.readyState === WebSocket.OPEN || client.readyState === WebSocket.CONNECTING) {
            activeClients++;
            client.terminate();
          }
        });
        console.log(`Terminated ${activeClients} client(s) for ${name} server.`);
        server.close((err) => {
          if (err) console.error(`Error closing ${name} WebSocket server:`, err);
          else console.log(`${name} WebSocket server closed.`);
          resolve();
        });
        setTimeout(() => {
          console.warn(`${name} WebSocket server close timed out.`);
          resolve();
        }, 5000);
      } else {
        resolve();
      }
    });
  };

  shutdownPromises.push(closeWebSocketServer(state.wsServer, "WebSocket"));

  try {
    await Promise.all(shutdownPromises);
    console.log("All WebSocket servers notified or closed.");

    if (state.isMasterProcess && (state.opcuaClient || state.opcuaSession)) {
      console.log("Master process proceeding with OPC UA disconnection...");
      await disconnectOPCUA();
    } else {
      console.log("Not master process or OPC UA was not active, no disconnection needed.");
    }

    console.log("Graceful shutdown sequence complete.");
    setTimeout(() => process.exit(0), 1000);

  } catch (err) {
    console.error("Error during graceful shutdown:", err);
    setTimeout(() => process.exit(1), 1000);
  }
}

if (typeof process !== 'undefined') {
  process.on("SIGINT", () => gracefulShutdown("SIGINT"));
  process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
  process.on('uncaughtException', (error, origin) => {
    console.error(`Uncaught Exception (PID: ${process.pid}):`, error);
    console.error('Exception origin:', origin);
  });
  process.on('unhandledRejection', (reason, promise) => {
    console.error(`Unhandled Rejection at (PID: ${process.pid}):`, promise);
    console.error('Reason:', reason);
  });
}

function getExternalDevicesState(): Record<string, boolean> {
  const deviceState: Record<string, boolean> = {};
  state.externalDevices.forEach((_, key) => {
    deviceState[key] = true;
  });
  return deviceState;
}

export { getExternalDevicesState, connectOPCUA, discoverAndSaveDatapoints, handleExternalData, ensureWebSocketServerInitialized };
export const getOpcuaSession = () => state.opcuaSession;
