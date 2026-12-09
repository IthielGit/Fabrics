import type { McpServer } from '@modelcontextprotocol/server'
import { describeDesignSchema } from '@fabrics/core/procedural-items'
import type { SceneOperations } from '../operations'

/**
 * `fabrics://schema/design` — the design (procedural recipe, versions 1 and 2) contract: JSON Schema generated
 * from core's `RecipeSchema`, the limits and rules only `validate_design` can check, and one
 * valid example.
 */
export function registerDesignSchema(server: McpServer, _bridge: SceneOperations): void {
  server.registerResource(
    'design-schema',
    'fabrics://schema/design',
    {
      title: 'Design schema',
      description:
        'JSON Schema, limits, rules and an example for Fabrics designs (procedural items). Author a design against it, then call validate_design, which is the authority.',
      mimeType: 'application/json',
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: 'application/json',
          text: JSON.stringify(describeDesignSchema()),
        },
      ],
    }),
  )
}
