import type { McpServer } from '@modelcontextprotocol/server'
import type { SceneOperations } from '../operations'
import type { AssetCatalog } from '../tools/asset-catalog'
import { registerAgentGuide } from './agent-guide'
import { registerCatalogItems } from './catalog-items'
import { registerConstraints } from './constraints'
import { registerDesignSchema } from './design-schema'
import { registerSceneCurrent } from './scene-current'
import { registerSceneSummary } from './scene-summary'

/**
 * Registers all MCP resources exposed by `@fabrics/mcp`.
 *
 * Resources:
 * - `fabrics://scene/current`          — application/json, full snapshot
 * - `fabrics://scene/current/summary`  — text/markdown, human summary
 * - `fabrics://catalog/items`          — application/json, host-supplied catalog
 * - `fabrics://constraints/{levelId}`  — application/json, per-level constraints
 * - `fabrics://schema/design`          — application/json, design contract for validate_design
 * - `fabrics://agent-guide`            — text/markdown, MCP-first agent guide
 * - `fabrics://agent/guide`            — text/markdown, legacy alias
 */
export function registerResources(
  server: McpServer,
  operations: SceneOperations,
  catalog?: AssetCatalog,
): void {
  registerAgentGuide(server, operations)
  registerSceneCurrent(server, operations)
  registerSceneSummary(server, operations)
  registerCatalogItems(server, operations, catalog)
  registerConstraints(server, operations)
  registerDesignSchema(server, operations)
}
