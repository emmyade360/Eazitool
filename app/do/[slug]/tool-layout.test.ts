import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TASKS } from '@/lib/tasks';
import { TOOL_LAYOUT } from './tool-layout';

describe('task page tool wiring', () => {
  const ui = readFileSync(join(__dirname, 'tool-ui.tsx'), 'utf8');

  it('has a layout and a component for every tool a task page opens', () => {
    for (const toolId of new Set(TASKS.map((t) => t.toolId))) {
      expect(TOOL_LAYOUT[toolId], toolId).toBeDefined();
      expect(ui, toolId).toContain(`'${toolId}': dynamic(`);
    }
  });
});
