import { Rpc } from "@opencode/plugin/rpc"

export const ContextStudioRpc = Rpc.define({
  id: "context-studio",
  methods: {
    inspect: {
      input: {
        type: "object",
        properties: {
          sessionID: { type: "string" },
          directory: { type: "string" },
        },
        required: ["sessionID"],
        additionalProperties: false,
      },
      output: {
        type: "object",
        additionalProperties: true,
      },
    },
    saveControls: {
      input: {
        type: "object",
        properties: {
          sessionID: { type: "string" },
          scope: { type: "string" },
          rules: { type: "object", additionalProperties: { type: "boolean" } },
          customSystem: { type: "string" },
          disabledTools: { type: "array", items: { type: "string" } },
        },
        required: ["sessionID", "rules", "customSystem", "disabledTools"],
        additionalProperties: false,
      },
      output: {
        type: "object",
        additionalProperties: true,
      },
    },
    compact: {
      input: {
        type: "object",
        properties: {
          sessionID: { type: "string" },
        },
        required: ["sessionID"],
        additionalProperties: false,
      },
      output: {
        type: "object",
        properties: {
          ok: { type: "boolean" },
        },
        required: ["ok"],
        additionalProperties: false,
      },
    },
  },
  events: {
    updated: {
      schema: {
        type: "object",
        properties: {
          sessionID: { type: "string" },
          at: { type: "number" },
        },
        required: ["sessionID", "at"],
        additionalProperties: false,
      },
    },
  },
})
