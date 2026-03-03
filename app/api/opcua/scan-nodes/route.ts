import { NextRequest, NextResponse } from 'next/server';
import {
    OPCUAClient,
    MessageSecurityMode,
    SecurityPolicy,
    AttributeIds,
    makeBrowsePath,
    ClientSession,
    ReferenceDescription,
    UserTokenType
} from 'node-opcua';

// Helper to browse recursively or just one level? 
// For "Scan", usually we want to find variables. 
// Browsing the entire root recursively is too slow.
// Let's assume we browse the "Objects" folder and maybe one level deep.
// Or just return the top level nodes for the user to pick?
// The user request implies "Scan" -> "Import all datapoints".
// So maybe we try to find all variables under "Objects".

async function browseFolder(session: ClientSession, nodeId: string): Promise<any[]> {
    try {
        const browseResult = await session.browse({
            nodeId,
            referenceTypeId: "Organizes",
            includeSubtypes: true,
            browseDirection: 0, // Forward
            resultMask: 63
        });

        // Also browse "HasComponent" / "HasProperty" to find variables
        const browseVars = await session.browse({
            nodeId,
            referenceTypeId: "HasChild",
            includeSubtypes: true,
            browseDirection: 0,
            resultMask: 63
        });

        const references = [...(browseResult.references || []), ...(browseVars.references || [])];
        const uniqueRefs = Array.from(new Map(references.map(item => [item.nodeId.toString(), item])).values());

        const nodes = [];
        for (const ref of uniqueRefs) {
            // Check if it's a variable
            if (ref.nodeClass.toString() === "Variable") {
                nodes.push({
                    name: ref.browseName.toString(),
                    nodeId: ref.nodeId.toString(),
                    type: "Variable"
                });
            } else if (ref.nodeClass.toString() === "Object") {
                // Recursively browse objects? Limit depth?
                // For this implementation, let's just return the object node, 
                // OR maybe go one level deeper?
                // Let's keep it flat for now to avoid infinite loops/timeouts 
                // and just return the object so UI might expand it later?
                // BUT the requirement is "Scan -> Import ALL". 
                // Let's try to go one level deeper for Objects to find variables.

                // For safety in this "v2" MVP, let's just list what we find at root Objects + Server
                nodes.push({
                    name: ref.browseName.toString(),
                    nodeId: ref.nodeId.toString(),
                    type: "Object"
                });
            }
        }
        return nodes;
    } catch (e) {
        console.error("Browse Error", e);
        return [];
    }
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { endpointUrl, username, password, securityMode } = body;

        if (!endpointUrl) {
            return NextResponse.json({ success: false, message: "Endpoint URL required" }, { status: 400 });
        }

        const client = OPCUAClient.create({
            endpointMustExist: false,
            securityMode: securityMode === 'Sign' ? MessageSecurityMode.Sign :
                securityMode === 'SignAndEncrypt' ? MessageSecurityMode.SignAndEncrypt :
                    MessageSecurityMode.None,
            securityPolicy: SecurityPolicy.None, // TODO: Map this correctly if needed
            connectionStrategy: {
                maxRetry: 1,
                initialDelay: 1000
            }
        });

        await client.connect(endpointUrl);

        let session;
        if (username && password) {
            session = await client.createSession({
                type: UserTokenType.UserName,
                userName: username,
                password: password
            });
        } else {
            session = await client.createSession();
        }

        // Browse "Objects" folder (ns=0;i=85)
        const nodes = await browseFolder(session, "ns=0;i=85");

        // If we found objects, maybe try to expand them ONCE to find variables? 
        // Example: "Inverter1" -> "Power", "Voltage"
        const expandedNodes = [];
        for (const node of nodes) {
            if (node.type === "Object") {
                const children = await browseFolder(session, node.nodeId);
                // Flatten: "Inverter1.Power"
                for (const child of children) {
                    if (child.type === "Variable") {
                        expandedNodes.push({
                            name: `${node.name}.${child.name}`,
                            id: child.nodeId,
                            source: 'opcua'
                        });
                    }
                }
            } else {
                expandedNodes.push({
                    name: node.name,
                    id: node.nodeId,
                    source: 'opcua'
                });
            }
        }

        await session.close();
        await client.disconnect();

        return NextResponse.json({ success: true, points: expandedNodes });

    } catch (error: any) {
        console.error("OPC UA Scan Error:", error);
        return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }
}
