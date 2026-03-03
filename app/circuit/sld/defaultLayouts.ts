
import { SLDLayout, SLDElementType } from '@/types/sld';

export const defaultSldLayouts: Record<string, SLDLayout> = {
    "Colombo-Office-Mini_Grid_SLD": {
        "layoutId": "Colombo-Office-Mini_Grid_SLD",
        "nodes": [
            {
                "id": "contactor_1753755096893_1l2t",
                "type": "contactor",
                "position": {
                    "x": 146.84369065358715,
                    "y": 36.14957683474191
                },
                "data": {
                    "label": "K1",
                    "elementType": SLDElementType.Contactor,
                    "status": "open",
                    "config": {
                        "normallyOpen": true,
                        "controlNodeId": "main_grid_supply_switch_out_m"
                    },
                    "dataPointLinks": [
                        {
                            "dataPointId": "main_grid_supply_switch_out_m",
                            "targetProperty": "contactor.isClosed",
                            "format": {
                                "type": "boolean",
                                "trueLabel": "1",
                                "falseLabel": "0"
                            },
                            "valueMapping": {
                                "type": "boolean",
                                "mapping": [
                                    {
                                        "value": false
                                    },
                                    {
                                        "value": true
                                    }
                                ],
                                "defaultValue": true
                            }
                        }
                    ],
                    "isDrillable": false
                },
                "width": 60,
                "height": 75,
                "selected": false,
                "positionAbsolute": {
                    "x": 146.84369065358715,
                    "y": 36.14957683474191
                },
                "dragging": false
            },
            {
                "id": "meter_1753755121193_8ygk",
                "type": "meter",
                "position": {
                    "x": -95.62148617359807,
                    "y": 374.98304025987807
                },
                "data": {
                    "label": "Energy Meter",
                    "elementType": SLDElementType.Meter,
                    "status": "reading",
                    "dataPointLinks": [
                        {
                            "dataPointId": "energy-management-model",
                            "targetProperty": "statusText",
                            "format": {
                                "type": "number"
                            },
                            "valueMapping": {
                                "type": "boolean",
                                "mapping": [
                                    {
                                        "value": "Running"
                                    },
                                    {
                                        "value": "Tripped"
                                    }
                                ],
                                "defaultValue": "Running"
                            }
                        }
                    ],
                    "isDrillable": false
                },
                "width": 110,
                "height": 95,
                "selected": false,
                "positionAbsolute": {
                    "x": -95.62148617359807,
                    "y": 374.98304025987807
                },
                "dragging": false
            },
            {
                "id": "switch_1753755181300_fybb",
                "type": "switch",
                "position": {
                    "x": 98.78287987349717,
                    "y": 172.1581984453934
                },
                "data": {
                    "label": "Switch",
                    "elementType": SLDElementType.Switch,
                    "status": "open",
                    "config": {
                        "switchType": "three-way"
                    },
                    "isDrillable": false
                },
                "width": 60,
                "height": 80,
                "selected": false,
                "positionAbsolute": {
                    "x": 98.78287987349717,
                    "y": 172.1581984453934
                },
                "dragging": false
            },
            {
                "id": "load_1753755209574_jo3a",
                "type": "load",
                "position": {
                    "x": 29.9253508962492,
                    "y": 308.45094062713997
                },
                "data": {
                    "label": "Load Center",
                    "elementType": SLDElementType.Load,
                    "status": "active",
                    "config": {
                        "loadType": "NonCritical"
                    },
                    "isDrillable": false
                },
                "width": 100,
                "height": 80,
                "selected": false,
                "positionAbsolute": {
                    "x": 29.9253508962492,
                    "y": 308.45094062713997
                },
                "dragging": false
            },
            {
                "id": "switch_1753755373025_pq8n",
                "type": "switch",
                "position": {
                    "x": 451.0807233817345,
                    "y": 27.224093542570586
                },
                "data": {
                    "label": "Switch",
                    "elementType": SLDElementType.Switch,
                    "status": "open",
                    "config": {
                        "switchType": "three-way"
                    },
                    "isDrillable": false
                },
                "width": 60,
                "height": 80,
                "selected": false,
                "positionAbsolute": {
                    "x": 451.0807233817345,
                    "y": 27.224093542570586
                },
                "dragging": false
            },
            {
                "id": "battery_1753755409488_txad",
                "type": "battery",
                "position": {
                    "x": 121.91755949347964,
                    "y": 417.254398384463
                },
                "data": {
                    "label": "Battery Bank",
                    "elementType": SLDElementType.Battery,
                    "status": "nominal",
                    "config": {
                        "capacityAh": 100,
                        "voltageNominalV": 48
                    },
                    "dataPointLinks": [
                        {
                            "dataPointId": "battery-capacity",
                            "targetProperty": "soc",
                            "format": {
                                "type": "number",
                                "suffix": "%"
                            }
                        },
                        {
                            "dataPointId": "battery-output-power",
                            "targetProperty": "powerFlow",
                            "format": {
                                "type": "number",
                                "suffix": "W"
                            }
                        }
                    ],
                    "isDrillable": false
                },
                "width": 70,
                "height": 100,
                "selected": false,
                "positionAbsolute": {
                    "x": 121.91755949347964,
                    "y": 417.254398384463
                },
                "dragging": false
            },
            {
                "id": "busbar_1753755439475_q6yq",
                "type": "busbar",
                "position": {
                    "x": 225.47118329938576,
                    "y": 75.2634193338877
                },
                "data": {
                    "label": "Main Bus",
                    "elementType": SLDElementType.Busbar,
                    "status": "energized",
                    "config": {
                        "width": 120,
                        "height": 10
                    }
                },
                "width": 120,
                "height": 10,
                "selected": false,
                "positionAbsolute": {
                    "x": 225.47118329938576,
                    "y": 75.2634193338877
                },
                "dragging": false
            },
            {
                "id": "contactor_1753755468743_ndcp",
                "type": "contactor",
                "position": {
                    "x": 452.2125287979833,
                    "y": 254.46119611851753
                },
                "data": {
                    "label": "K1",
                    "elementType": SLDElementType.Contactor,
                    "status": "open",
                    "config": {
                        "normallyOpen": true
                    }
                },
                "width": 60,
                "height": 75,
                "selected": false,
                "positionAbsolute": {
                    "x": 452.2125287979833,
                    "y": 254.46119611851753
                },
                "dragging": false
            },
            {
                "id": "panel_1753755555090_otq2",
                "type": "panel",
                "position": {
                    "x": 236.65150481037972,
                    "y": 431.9508329910999
                },
                "data": {
                    "label": "PV Array",
                    "elementType": SLDElementType.Panel,
                    "status": "producing",
                    "dataPointLinks": [
                        {
                            "dataPointId": "input-power-pv1",
                            "targetProperty": "powerOutput",
                            "format": {
                                "type": "number",
                                "suffix": "W"
                            }
                        },
                        {
                            "dataPointId": "input-power-pv1",
                            "targetProperty": "panel.powerGeneration",
                            "format": {
                                "type": "number",
                                "suffix": "W"
                            }
                        }
                    ],
                    "isDrillable": false,
                    "config": {
                        "powerRatingWp": 1000,
                        "technology": "Poly-Si"
                    }
                },
                "width": 95,
                "height": 80,
                "selected": false,
                "positionAbsolute": {
                    "x": 236.65150481037972,
                    "y": 431.9508329910999
                },
                "dragging": false
            },
            {
                "id": "contactor_1753755692424_wi8y",
                "type": "contactor",
                "position": {
                    "x": 590.0580819573746,
                    "y": 33.64678114061235
                },
                "data": {
                    "label": "K1",
                    "elementType": SLDElementType.Contactor,
                    "status": "open",
                    "config": {
                        "normallyOpen": true,
                        "controlNodeId": "goodwe-inverter-modbus-mode"
                    },
                    "dataPointLinks": [
                        {
                            "dataPointId": "goodwe-inverter-modbus-mode",
                            "targetProperty": "contactor.isClosed",
                            "format": {
                                "type": "number"
                            },
                            "valueMapping": {
                                "type": "boolean",
                                "mapping": [
                                    {
                                        "value": true
                                    },
                                    {
                                        "value": false
                                    }
                                ],
                                "defaultValue": true
                            }
                        }
                    ],
                    "isDrillable": false
                },
                "width": 60,
                "height": 75,
                "selected": false,
                "positionAbsolute": {
                    "x": 590.0580819573746,
                    "y": 33.64678114061235
                },
                "dragging": false
            },
            {
                "id": "textLabel_1753756033540_7uzy",
                "type": "textLabel",
                "position": {
                    "x": 207.87065749929906,
                    "y": 7.904374261567085
                },
                "data": {
                    "label": "Info Label",
                    "elementType": SLDElementType.TextLabel,
                    "status": "nominal",
                    "text": "Mini-Grid Main SLD",
                    "styleConfig": {
                        "fontSize": "16px",
                        "padding": "3px 5px",
                        "color": "var(--muted-foreground)",
                        "fontWeight": 600,
                        "backgroundColor": "#6e56e6"
                    },
                    "isDrillable": false
                },
                "positionAbsolute": {
                    "x": 207.87065749929906,
                    "y": 7.904374261567085
                },
                "width": 158,
                "height": 25,
                "style": {
                    "width": 157.546875,
                    "height": 25.2
                },
                "selected": false,
                "dragging": false
            },
            {
                "id": "contactor_1753756104907_jiqb",
                "type": "contactor",
                "position": {
                    "x": 257.1343368785637,
                    "y": 114.31905438559073
                },
                "data": {
                    "label": "K1",
                    "elementType": SLDElementType.Contactor,
                    "status": "open",
                    "config": {
                        "normallyOpen": true
                    }
                },
                "width": 60,
                "height": 75,
                "selected": false,
                "positionAbsolute": {
                    "x": 257.1343368785637,
                    "y": 114.31905438559073
                },
                "dragging": false
            },
            {
                "id": "grid_1753761528923_vk0a",
                "type": "grid",
                "position": {
                    "x": -84.15708821708552,
                    "y": 0.6055690630396384
                },
                "data": {
                    "label": "Utility Grid",
                    "elementType": SLDElementType.Grid,
                    "status": "connected",
                    "config": {
                        "voltageLevel": "11kV",
                        "frequencyHz": 50
                    },
                    "isDrillable": false,
                    "dataPointLinks": [
                        {
                            "dataPointId": "inverter-output-total-apparent-power",
                            "targetProperty": "statusText",
                            "format": {
                                "type": "number",
                                "suffix": "VA"
                            }
                        }
                    ]
                },
                "width": 85,
                "height": 90,
                "selected": false,
                "positionAbsolute": {
                    "x": -84.15708821708552,
                    "y": 0.6055690630396384
                },
                "dragging": false
            },
            {
                "id": "inverter_1753761876741_5dfz",
                "type": "inverter",
                "position": {
                    "x": 290.27200259494543,
                    "y": 272.9373838834616
                },
                "data": {
                    "label": "PV Inverter",
                    "elementType": SLDElementType.Inverter,
                    "status": "nominal",
                    "config": {
                        "ratedPower": 10,
                        "inverterType": "hybrid",
                        "maxOperatingTemperature": 70
                    },
                    "dataPointLinks": [
                        {
                            "dataPointId": "inverter-output-total-apparent-power",
                            "targetProperty": "inverter.powerOutput",
                            "format": {
                                "type": "number",
                                "suffix": "VA"
                            }
                        },
                        {
                            "dataPointId": "heat-sink-temperature",
                            "targetProperty": "temperature",
                            "format": {
                                "type": "number",
                                "suffix": "°C"
                            }
                        }
                    ],
                    "isDrillable": false
                },
                "width": 95,
                "height": 95,
                "selected": false,
                "positionAbsolute": {
                    "x": 290.27200259494543,
                    "y": 272.9373838834616
                },
                "dragging": false
            },
            {
                "id": "textLabel_1753762184557_eb9a",
                "type": "textLabel",
                "position": {
                    "x": 54.02744068495224,
                    "y": 97.63826748427857
                },
                "data": {
                    "label": "Info Label",
                    "elementType": SLDElementType.TextLabel,
                    "status": "nominal",
                    "text": "Your text here",
                    "styleConfig": {
                        "fontSize": "14px",
                        "padding": "3px 5px",
                        "color": "var(--muted-foreground)",
                        "fontWeight": "bold"
                    },
                    "dataPointLinks": [
                        {
                            "dataPointId": "inverter-output-total-power",
                            "targetProperty": "text",
                            "format": {
                                "type": "number",
                                "suffix": "W"
                            }
                        }
                    ],
                    "isDrillable": false
                },
                "positionAbsolute": {
                    "x": 54.02744068495224,
                    "y": 97.63826748427857
                },
                "width": 47,
                "height": 23,
                "style": {
                    "width": 46.572265625,
                    "height": 22.8
                },
                "selected": false,
                "dragging": false
            },
            {
                "id": "panel_1763018951890_fhao",
                "type": "panel",
                "position": {
                    "x": 572.5913134162702,
                    "y": 430.4177263661709
                },
                "data": {
                    "label": "PV Array",
                    "elementType": SLDElementType.Panel,
                    "status": "producing"
                },
                "width": 95,
                "height": 80,
                "selected": false,
                "positionAbsolute": {
                    "x": 572.5913134162702,
                    "y": 430.4177263661709
                },
                "dragging": false
            },
            {
                "id": "panel_1763019047171_jiia",
                "type": "panel",
                "position": {
                    "x": 372.22858400464486,
                    "y": 431.53300937622635
                },
                "data": {
                    "label": "PV Array",
                    "elementType": SLDElementType.Panel,
                    "status": "producing",
                    "config": {
                        "powerRatingWp": 2000
                    },
                    "isDrillable": false,
                    "dataPointLinks": [
                        {
                            "dataPointId": "input-power-pv2",
                            "targetProperty": "panel.powerGeneration",
                            "format": {
                                "type": "number",
                                "suffix": "W"
                            }
                        }
                    ]
                },
                "width": 95,
                "height": 80,
                "selected": false,
                "positionAbsolute": {
                    "x": 372.22858400464486,
                    "y": 431.53300937622635
                },
                "dragging": false
            },
            {
                "id": "inverter_1763019227439_lo1j",
                "type": "inverter",
                "position": {
                    "x": 576.1927615867487,
                    "y": 248.12273721187785
                },
                "data": {
                    "label": "PV Inverter",
                    "elementType": SLDElementType.Inverter,
                    "status": "nominal",
                    "config": {
                        "ratedPower": 10
                    },
                    "isDrillable": false
                },
                "width": 95,
                "height": 95,
                "selected": false,
                "positionAbsolute": {
                    "x": 576.1927615867487,
                    "y": 248.12273721187785
                },
                "dragging": false
            }
        ],
        "edges": [
            {
                "type": "animatedFlow",
                "style": {
                    "strokeWidth": 3
                },
                "data": {
                    "animationSettings": {
                        "animationType": "dynamic_power_flow",
                        "gridNetFlowDataPointId": "pac-l-inverter-power",
                        "speedMultiplier": 10,
                        "invertFlowDirection": false
                    }
                },
                "source": "switch_1753755181300_fybb",
                "sourceHandle": "out_pos1",
                "target": "load_1753755209574_jo3a",
                "targetHandle": "top_in",
                "id": "reactflow__edge-switch_1753755181300_fybbout_pos1-load_1753755209574_jo3atop_in",
                "selected": false
            },
            {
                "type": "animatedFlow",
                "style": {
                    "strokeWidth": 3
                },
                "data": {
                    "animationSettings": {
                        "animationType": "dynamic_power_flow",
                        "gridNetFlowDataPointId": "inverter-output-total-power",
                        "speedMultiplier": 10,
                        "invertFlowDirection": false
                    }
                },
                "source": "contactor_1753755096893_1l2t",
                "sourceHandle": "bottom_out",
                "target": "busbar_1753755439475_q6yq",
                "targetHandle": "top-25",
                "id": "reactflow__edge-contactor_1753755096893_1l2tbottom_out-busbar_1753755439475_q6yqtop-25",
                "selected": false
            },
            {
                "type": "animatedFlow",
                "style": {
                    "strokeWidth": 3
                },
                "data": {
                    "animationSettings": {
                        "animationType": "dynamic_power_flow",
                        "gridNetFlowDataPointId": "inverter-output-total-power",
                        "speedMultiplier": 10,
                        "invertFlowDirection": false
                    }
                },
                "source": "busbar_1753755439475_q6yq",
                "sourceHandle": "bottom-75",
                "target": "switch_1753755373025_pq8n",
                "targetHandle": "common_in",
                "id": "reactflow__edge-busbar_1753755439475_q6yqbottom-75-switch_1753755373025_pq8ncommon_in",
                "selected": false
            },
            {
                "type": "animatedFlow",
                "style": {
                    "strokeWidth": 3
                },
                "data": {
                    "animationSettings": {
                        "animationType": "dynamic_power_flow",
                        "gridNetFlowDataPointId": "pac-l-inverter-power",
                        "speedMultiplier": 10,
                        "invertFlowDirection": false
                    }
                },
                "source": "switch_1753755373025_pq8n",
                "sourceHandle": "out_pos1",
                "target": "contactor_1753755468743_ndcp",
                "targetHandle": "top_in",
                "id": "reactflow__edge-switch_1753755373025_pq8nout_pos1-contactor_1753755468743_ndcptop_in",
                "selected": false
            },
            {
                "type": "animatedFlow",
                "style": {
                    "strokeWidth": 3
                },
                "data": {
                    "animationSettings": {
                        "animationType": "dynamic_power_flow",
                        "gridNetFlowDataPointId": "goodwe-inverter-modbus-mode",
                        "speedMultiplier": 10,
                        "invertFlowDirection": false
                    },

                    "label": "Unnamed Element",
                    "flowType": "",
                    "voltageLevel": "",
                    "cableType": ""
                },
                "source": "switch_1753755373025_pq8n",
                "sourceHandle": "out_pos2",
                "target": "contactor_1753755692424_wi8y",
                "targetHandle": "top_in",
                "id": "reactflow__edge-switch_1753755373025_pq8nout_pos2-contactor_1753755692424_wi8ytop_in",
                "selected": false
            },
            {
                "type": "animatedFlow",
                "style": {
                    "strokeWidth": 3
                },
                "data": {
                    "animationSettings": {
                        "animationType": "dynamic_power_flow",
                        "gridNetFlowDataPointId": "pac-l-inverter-power",
                        "speedMultiplier": 10,
                        "invertFlowDirection": false
                    }
                },
                "source": "busbar_1753755439475_q6yq",
                "sourceHandle": "bottom-50",
                "target": "contactor_1753756104907_jiqb",
                "targetHandle": "top_in",
                "id": "reactflow__edge-busbar_1753755439475_q6yqbottom-50-contactor_1753756104907_jiqbtop_in",
                "selected": false
            },
            {
                "type": "animatedFlow",
                "style": {
                    "strokeWidth": 3
                },
                "data": {
                    "animationSettings": {
                        "animationType": "constant_unidirectional",
                        "constantFlowDirection": "forward",
                        "constantFlowSpeed": "fast"
                    },

                    "label": "Data",
                    "flowType": "DATA_BUS",
                    "voltageLevel": "MV",
                    "cableType": ""
                },
                "source": "grid_1753761528923_vk0a",
                "sourceHandle": "comms_out",
                "target": "meter_1753755121193_8ygk",
                "targetHandle": "top_in",
                "id": "reactflow__edge-grid_1753761528923_vk0acomms_out-meter_1753755121193_8ygktop_in",
                "selected": false
            },
            {
                "type": "animatedFlow",
                "style": {
                    "strokeWidth": 3
                },
                "data": {
                    "animationSettings": {
                        "animationType": "dynamic_power_flow",
                        "gridNetFlowDataPointId": "inverter-output-total-power",
                        "speedMultiplier": 10,
                        "invertFlowDirection": false
                    }
                },
                "source": "grid_1753761528923_vk0a",
                "sourceHandle": "trip_out",
                "target": "switch_1753755181300_fybb",
                "targetHandle": "common_in",
                "id": "reactflow__edge-grid_1753761528923_vk0atrip_out-switch_1753755181300_fybbcommon_in",
                "selected": false
            },
            {
                "type": "animatedFlow",
                "style": {
                    "strokeWidth": 3
                },
                "data": {
                    "animationSettings": {
                        "animationType": "dynamic_power_flow",
                        "gridNetFlowDataPointId": "inverter-output-total-power",
                        "speedMultiplier": 10,
                        "invertFlowDirection": false
                    }
                },
                "source": "grid_1753761528923_vk0a",
                "sourceHandle": "trip_out",
                "target": "contactor_1753755096893_1l2t",
                "targetHandle": "top_in",
                "id": "reactflow__edge-grid_1753761528923_vk0atrip_out-contactor_1753755096893_1l2ttop_in",
                "selected": false
            },
            {
                "type": "animatedFlow",
                "style": {
                    "strokeWidth": 3
                },
                "data": {
                    "animationSettings": {
                        "animationType": "dynamic_power_flow",
                        "gridNetFlowDataPointId": "pac-l-inverter-power",
                        "speedMultiplier": 10,
                        "invertFlowDirection": false
                    }
                },
                "source": "inverter_1753761876741_5dfz",
                "sourceHandle": "top_out",
                "target": "contactor_1753756104907_jiqb",
                "targetHandle": "bottom_out",
                "id": "reactflow__edge-inverter_1753761876741_5dfztop_out-contactor_1753756104907_jiqbbottom_out",
                "selected": false
            },
            {
                "type": "animatedFlow",
                "style": {
                    "strokeWidth": 3
                },
                "data": {
                    "animationSettings": {
                        "animationType": "constant_unidirectional",
                        "constantFlowDirection": "forward",
                        "constantFlowSpeed": "medium"
                    }
                },
                "source": "panel_1753755555090_otq2",
                "sourceHandle": "top_out",
                "target": "inverter_1753761876741_5dfz",
                "targetHandle": "bottom_left",
                "id": "reactflow__edge-panel_1753755555090_otq2top_out-inverter_1753761876741_5dfzbottom_left",
                "selected": true
            },
            {
                "type": "animatedFlow",
                "style": {
                    "strokeWidth": 3
                },
                "data": {
                    "animationSettings": {
                        "animationType": "dynamic_power_flow",
                        "gridNetFlowDataPointId": "pac-l-inverter-power",
                        "speedMultiplier": 10,
                        "invertFlowDirection": false
                    }
                },
                "source": "battery_1753755409488_txad",
                "sourceHandle": "top_out",
                "target": "inverter_1753761876741_5dfz",
                "targetHandle": "right_in",
                "id": "reactflow__edge-battery_1753755409488_txadtop_out-inverter_1753761876741_5dfzright_in",
                "selected": false
            },
            {
                "type": "animatedFlow",
                "style": {
                    "strokeWidth": 3
                },
                "data": {
                    "animationSettings": {
                        "animationType": "constant_unidirectional",
                        "constantFlowDirection": "forward",
                        "constantFlowSpeed": "medium"
                    }
                },
                "source": "panel_1763018951890_fhao",
                "sourceHandle": "top_out",
                "target": "inverter_1763019227439_lo1j",
                "targetHandle": "bottom_right",
                "id": "reactflow__edge-panel_1763018951890_fhaotop_out-inverter_1763019227439_lo1jbottom_right",
                "selected": true
            },
            {
                "type": "animatedFlow",
                "style": {
                    "strokeWidth": 3
                },
                "data": {
                    "animationSettings": {
                        "animationType": "constant_unidirectional",
                        "constantFlowDirection": "forward",
                        "constantFlowSpeed": "medium"
                    }
                },
                "source": "panel_1763019047171_jiia",
                "sourceHandle": "top_out",
                "target": "inverter_1753761876741_5dfz",
                "targetHandle": "bottom_right",
                "id": "reactflow__edge-panel_1763019047171_jiiatop_out-inverter_1753761876741_5dfzbottom_right",
                "selected": true
            },
            {
                "type": "animatedFlow",
                "style": {
                    "strokeWidth": 3
                },
                "data": {
                    "animationSettings": {
                        "animationType": "dynamic_power_flow",
                        "gridNetFlowDataPointId": "pac-l-inverter-power",
                        "speedMultiplier": 10,
                        "invertFlowDirection": false
                    }
                },
                "source": "contactor_1753755692424_wi8y",
                "sourceHandle": "bottom_out",
                "target": "inverter_1763019227439_lo1j",
                "targetHandle": "right_in",
                "id": "reactflow__edge-contactor_1753755692424_wi8ybottom_out-inverter_1763019227439_lo1jright_in",
                "selected": false
            },
            {
                "type": "animatedFlow",
                "style": {
                    "strokeWidth": 3
                },
                "data": {
                    "animationSettings": {
                        "animationType": "constant_unidirectional",
                        "constantFlowDirection": "forward",
                        "constantFlowSpeed": "medium"
                    }
                },
                "source": "panel_1753755555090_otq2",
                "sourceHandle": "dc_out",
                "target": "inverter_1753761876741_5dfz",
                "targetHandle": "dc_in_solar_1",
                "id": "reactflow__edge-panel_1753755555090_otq2dc_out-inverter_1753761876741_5dfzdc_in_solar_1",
                "selected": true
            },
            {
                "type": "animatedFlow",
                "style": {
                    "strokeWidth": 3
                },
                "data": {
                    "animationSettings": {
                        "animationType": "constant_unidirectional",
                        "constantFlowDirection": "forward",
                        "constantFlowSpeed": "medium"
                    }
                },
                "source": "panel_1763019047171_jiia",
                "sourceHandle": "dc_out",
                "target": "inverter_1753761876741_5dfz",
                "targetHandle": "dc_in_solar_1",
                "id": "reactflow__edge-panel_1763019047171_jiiadc_out-inverter_1753761876741_5dfzdc_in_solar_1",
                "selected": true
            },
            {
                "type": "animatedFlow",
                "style": {
                    "strokeWidth": 3
                },
                "data": {
                    "animationSettings": {
                        "animationType": "dynamic_power_flow",
                        "gridNetFlowDataPointId": "pac-l-inverter-power",
                        "speedMultiplier": 10,
                        "invertFlowDirection": false
                    }
                },
                "source": "contactor_1753756104907_jiqb",
                "sourceHandle": "bottom_out",
                "target": "inverter_1753761876741_5dfz",
                "targetHandle": "ac_grid_in_hybrid",
                "id": "reactflow__edge-contactor_1753756104907_jiqbbottom_out-inverter_1753761876741_5dfzac_grid_in_hybrid",
                "selected": false
            },
            {
                "type": "animatedFlow",
                "style": {
                    "strokeWidth": 3
                },
                "data": {
                    "animationSettings": {
                        "animationType": "dynamic_power_flow",
                        "gridNetFlowDataPointId": "pac-l-inverter-power",
                        "speedMultiplier": 10,
                        "invertFlowDirection": false
                    }
                },
                "source": "inverter_1753761876741_5dfz",
                "sourceHandle": "ac_out",
                "target": "battery_1753755409488_txad",
                "targetHandle": "dc_io",
                "id": "reactflow__edge-inverter_1753761876741_5dfzac_out-battery_1753755409488_txaddc_io",
                "selected": false
            },
            {
                "type": "animatedFlow",
                "style": {
                    "strokeWidth": 3
                },
                "data": {
                    "animationSettings": {
                        "animationType": "constant_unidirectional",
                        "constantFlowDirection": "forward",
                        "constantFlowSpeed": "medium"
                    }
                },
                "source": "panel_1763018951890_fhao",
                "sourceHandle": "dc_out",
                "target": "inverter_1763019227439_lo1j",
                "targetHandle": "dc_in_solar_1",
                "id": "reactflow__edge-panel_1763018951890_fhaodc_out-inverter_1763019227439_lo1jdc_in_solar_1",
                "selected": true
            },
            {
                "type": "animatedFlow",
                "style": {
                    "strokeWidth": 3
                },
                "data": {
                    "animationSettings": {
                        "animationType": "dynamic_power_flow",
                        "gridNetFlowDataPointId": "pac-l-inverter-power",
                        "speedMultiplier": 10,
                        "invertFlowDirection": false
                    }
                },
                "source": "contactor_1753755692424_wi8y",
                "sourceHandle": "bottom_out",
                "target": "inverter_1763019227439_lo1j",
                "targetHandle": "ac_grid_interface_on_grid",
                "id": "reactflow__edge-contactor_1753755692424_wi8ybottom_out-inverter_1763019227439_lo1jac_grid_interface_on_grid",
                "selected": false
            },
            {
                "type": "animatedFlow",
                "style": {
                    "strokeWidth": 3
                },
                "data": {
                    "animationSettings": {
                        "animationType": "dynamic_power_flow",
                        "gridNetFlowDataPointId": "pac-l-inverter-power",
                        "speedMultiplier": 10,
                        "invertFlowDirection": false
                    }
                },
                "source": "inverter_1753761876741_5dfz",
                "sourceHandle": "ac_out",
                "target": "load_1753755209574_jo3a",
                "targetHandle": "top_in",
                "id": "reactflow__edge-inverter_1753761876741_5dfzac_out-load_1753755209574_jo3atop_in",
                "selected": false
            }
        ],
        "viewport": {
            "x": 502.3291262135922,
            "y": 94.7973462783172,
            "zoom": 1.0299029126213592
        },
        "meta": {
            "globalAnimationSettings": {
                "animationType": "dynamic_power_flow",
                "gridNetFlowDataPointId": "pac-l-inverter-power",
                "speedMultiplier": 10,
                "invertFlowDirection": false,
                "globallyInvertDefaultDynamicFlowLogic": false
            }
        }
    }
};
